"""
Lease Flow API - فلو کامل قرارداد اجاره
مطابق با lease-flow.html (Figma IP-6 تا IP-36)

فازها:
  1. اطلاعات مالک  (IP-6 حقیقی | IP-20 حقوقی | IP-21 دو امضا)
  2. اطلاعات مستاجر (IP-8)
  3. امکانات + مشخصات ملک (IP-9, 13, 26, 10, 11)
  4. مدت و تاریخ‌ها (IP-12)
  5. پرداخت ساده (IP-14→16→18) یا چندمرحله (IP-17→27→18)
  6. پیش‌نویس (IP-19→28)
  7. امضا واریانت v31/v32/v33 (IP-34→35→45)
  8. موفقیت (IP-36)
"""
import uuid
import secrets
from datetime import datetime, timezone, date
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel, field_validator

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.contract_flow import (
    ContractFlowContract, ContractFlowParty, ContractFlowSigning,
    ContractFlowPartyRole, SigningVariant,
)
from app.models.contract_installment import (
    ContractInstallment, ContractPaymentBranch,
    InstallmentStatus, PaymentBranchType, ContractType,
)
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Lease Flow"])

# ─── مراحل فلو (مطابق Figma) ─────────────────────────────────────────────────
FLOW_STEPS = [
    "start", "owner_natural", "owner_legal", "owner_legal_2",
    "tenant", "amenities_9", "amenities_13", "amenities_crop",
    "specs_10", "specs_11", "dates_12",
    "pay_14", "pay_16", "pay_17", "pay_27", "pay_18",
    "draft_19", "draft_28",
    "sign_gate", "sign_34", "sign_35", "sign_45",
    "success_36",
]

STEP_PHASES = {
    "start": 0,
    "owner_natural": 1, "owner_legal": 1, "owner_legal_2": 1,
    "tenant": 2,
    "amenities_9": 3, "amenities_13": 3, "amenities_crop": 3,
    "specs_10": 3, "specs_11": 3,
    "dates_12": 4,
    "pay_14": 5, "pay_16": 5, "pay_17": 5, "pay_27": 5, "pay_18": 5,
    "draft_19": 6, "draft_28": 6,
    "sign_gate": 7, "sign_34": 7, "sign_35": 7, "sign_45": 7,
    "success_36": 8,
}

PHASE_MAX = 8


# ─── Schemas ──────────────────────────────────────────────────────────────────

class OwnerNaturalData(BaseModel):
    """IP-6: اطلاعات مالک حقیقی"""
    full_name: str
    national_code: str
    mobile: str
    address: Optional[str] = None
    postal_code: Optional[str] = None
    bank_card_number: Optional[str] = None
    sheba_number: Optional[str] = None

    @field_validator("national_code")
    @classmethod
    def validate_nc(cls, v):
        if not v.isdigit() or len(v) != 10:
            raise ValueError("کد ملی باید ۱۰ رقم باشد")
        return v


class OwnerLegalData(BaseModel):
    """IP-20: اطلاعات مالک حقوقی"""
    company_name: str
    company_registration_number: str
    is_knowledge_based: bool = False
    bank_card_number: Optional[str] = None
    # صاحبان امضا
    signatories: List[dict] = []  # [{name, national_code, position}]


class TenantData(BaseModel):
    """IP-8: اطلاعات مستاجر"""
    full_name: str
    national_code: str
    mobile: str
    address: Optional[str] = None

    @field_validator("national_code")
    @classmethod
    def validate_nc(cls, v):
        if not v.isdigit() or len(v) != 10:
            raise ValueError("کد ملی باید ۱۰ رقم باشد")
        return v


class AmenitiesData(BaseModel):
    """IP-9/10/11: امکانات و مشخصات ملک"""
    # IP-9: تصاویر
    images: List[str] = []
    # IP-10: چک‌لیست
    has_parking: bool = False
    has_storage: bool = False
    has_telephone: bool = False
    has_elevator: bool = False
    # IP-11: تفصیل
    area: Optional[float] = None
    floor: Optional[int] = None
    total_floors: Optional[int] = None
    rooms: Optional[int] = None
    bathroom_count: int = 1
    heating_system: Optional[str] = None
    cooling_system: Optional[str] = None
    kitchen_type: Optional[str] = None
    address: Optional[str] = None
    description: Optional[str] = None


class DatesData(BaseModel):
    """IP-12: مدت و تاریخ‌ها"""
    start_date: date
    end_date: date
    handover_date: Optional[date] = None
    payment_branch: str = "simple"  # simple | multi


class PaymentSimpleData(BaseModel):
    """IP-14/16: پرداخت ساده"""
    deposit_amount: int
    rent_amount: int
    payment_day: int = 1  # روز پرداخت ماهانه
    check_image_url: Optional[str] = None  # IP-16
    check_number: Optional[str] = None
    check_bank: Optional[str] = None


class PaymentInstallment(BaseModel):
    amount: int
    due_date: date
    check_image_url: Optional[str] = None
    check_number: Optional[str] = None


class PaymentMultiData(BaseModel):
    """IP-17/27: پرداخت چندمرحله"""
    deposit_amount: int
    installments: List[PaymentInstallment]


class SignRequest(BaseModel):
    """IP-31/32/33/34/35/45: امضا"""
    party_id: uuid.UUID
    signing_variant: SigningVariant = SigningVariant.V31
    otp_code: Optional[str] = None
    image_url: Optional[str] = None  # برای v32


class FlowStepData(BaseModel):
    """ارسال داده برای هر مرحله"""
    step: str
    data: dict = {}


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _gen_contract_id() -> str:
    return "LEASE-" + secrets.token_hex(8).upper()


async def _get_contract(db: AsyncSession, contract_id: str, user_id: uuid.UUID) -> ContractFlowContract:
    result = await db.execute(select(ContractFlowContract).where(ContractFlowContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    if contract.created_by != user_id:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")
    return contract


def _resolve_next(step: str, terms: dict) -> Optional[str]:
    """منطق انتقال بین مراحل - مطابق lease-flow.html"""
    a = terms.get("assumptions", {})
    match step:
        case "start":
            return "owner_legal" if a.get("owner_entry") == "legal" else "owner_natural"
        case "owner_natural":
            return "tenant" if not a.get("skip_tenant") else "amenities_9"
        case "owner_legal":
            if a.get("legal_signatory_count", 1) >= 2:
                return "owner_legal_2"
            return "tenant" if not a.get("skip_tenant") else "amenities_9"
        case "owner_legal_2":
            return "tenant" if not a.get("skip_tenant") else "amenities_9"
        case "tenant":
            return "amenities_9"
        case "amenities_9":
            return "amenities_13"
        case "amenities_13":
            return "amenities_crop"
        case "amenities_crop":
            return "specs_10"
        case "specs_10":
            return "specs_11"
        case "specs_11":
            return "dates_12"
        case "dates_12":
            return "pay_17" if a.get("payment_branch") == "multi" else "pay_14"
        case "pay_14":
            return "pay_16" if a.get("insert_pay16", True) else "pay_18"
        case "pay_16":
            return "pay_18"
        case "pay_17":
            return "pay_27" if a.get("insert_pay27", True) else "pay_18"
        case "pay_27":
            return "pay_18"
        case "pay_18":
            return "draft_19"
        case "draft_19":
            return "draft_28" if a.get("require_draft28", True) else "sign_gate"
        case "draft_28":
            return "sign_gate"
        case "sign_gate":
            return "sign_34"
        case "sign_34":
            return "sign_35"
        case "sign_35":
            return "sign_45" if a.get("show_sign45") else "success_36"
        case "sign_45":
            return "success_36"
        case "success_36":
            return None
    return None


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.post("/lease-flow/start", status_code=status.HTTP_201_CREATED)
async def start_lease_flow(
    owner_entry: str = Query("natural", regex="^(natural|legal)$"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """شروع فلو قرارداد اجاره - IP-Start"""
    contract_id = _gen_contract_id()
    contract = ContractFlowContract(
        id=contract_id,
        contract_type="rent",
        status="draft",
        created_by=current_user.id,
        terms_json={
            "assumptions": {
                "owner_entry": owner_entry,
                "skip_tenant": False,
                "legal_signatory_count": 1,
                "payment_branch": "simple",
                "insert_pay16": True,
                "insert_pay27": True,
                "require_draft28": True,
                "show_sign45": False,
                "sign_variant": "v31",
            },
            "phases": {},
        },
    )
    db.add(contract)
    await db.flush()

    next_step = _resolve_next("start", contract.terms_json)
    return {
        "contract_id": contract_id,
        "current_step": "start",
        "next_step": next_step,
        "phase": STEP_PHASES.get("start", 0),
        "progress_percent": 0,
    }


@router.get("/lease-flow/{contract_id}/state")
async def get_flow_state(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """وضعیت فعلی فلو"""
    contract = await _get_contract(db, contract_id, current_user.id)
    terms = contract.terms_json or {}
    current_step = terms.get("current_step") or "start"
    next_step = _resolve_next(current_step, terms)
    phase = STEP_PHASES.get(current_step, 0)

    return {
        "contract_id": contract_id,
        "status": contract.status,
        "current_step": current_step,
        "next_step": next_step,
        "phase": phase,
        "phase_max": PHASE_MAX,
        "progress_percent": round(phase / PHASE_MAX * 100),
        "terms": terms.get("phases", {}),
        "assumptions": terms.get("assumptions", {}),
    }


@router.post("/lease-flow/{contract_id}/step/{step}")
async def submit_step(
    contract_id: str,
    step: str,
    body: FlowStepData,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """ثبت داده یک مرحله و پیشروی در فلو"""
    contract = await _get_contract(db, contract_id, current_user.id)
    terms = contract.terms_json or {"assumptions": {}, "phases": {}}

    # ذخیره داده مرحله
    terms.setdefault("phases", {})[step] = body.data
    # ذخیره history برای back
    history = terms.setdefault("history", [])
    if terms.get("current_step") and terms["current_step"] != step:
        history.append(terms["current_step"])
    terms["current_step"] = step

    # پردازش خاص هر مرحله
    await _process_step(db, contract, step, body.data, terms, current_user)

    contract.terms_json = terms
    await db.flush()

    next_step = _resolve_next(step, terms)
    return {
        "contract_id": contract_id,
        "completed_step": step,
        "next_step": next_step,
        "phase": STEP_PHASES.get(step, 0),
        "progress_percent": round(STEP_PHASES.get(step, 0) / PHASE_MAX * 100),
        "status": contract.status,
    }


async def _process_step(db, contract, step, data, terms, user):
    """پردازش منطق خاص هر مرحله"""
    cid = contract.id

    if step in ("owner_natural", "owner_legal", "owner_legal_2"):
        # ایجاد/آپدیت party مالک
        existing = await db.execute(
            select(ContractFlowParty).where(and_(
                ContractFlowParty.contract_id == cid,
                ContractFlowParty.role == ContractFlowPartyRole.OWNER,
            ))
        )
        party = existing.scalar_one_or_none()
        is_legal = step == "owner_legal" or step == "owner_legal_2"

        if not party:
            party = ContractFlowParty(
                contract_id=cid,
                role=ContractFlowPartyRole.OWNER,
                user_id=user.id,
                signatory_order=1,
                is_legal_entity=is_legal,
            )
            db.add(party)

        party.full_name = data.get("full_name") or data.get("company_name")
        party.national_code = data.get("national_code") or data.get("company_registration_number")
        party.mobile = data.get("mobile")
        party.is_legal_entity = is_legal
        if is_legal:
            party.company_name = data.get("company_name")
            party.company_registration_number = data.get("company_registration_number")
            # صاحبان امضای اضافه (IP-21)
            for i, sig in enumerate(data.get("signatories", []), start=2):
                db.add(ContractFlowParty(
                    contract_id=cid,
                    role=ContractFlowPartyRole.OWNER,
                    full_name=sig.get("name"),
                    national_code=sig.get("national_code"),
                    company_representative_position=sig.get("position"),
                    signatory_order=i,
                    is_primary_signatory=True,
                    is_legal_entity=True,
                ))
        await db.flush()

    elif step == "tenant":
        existing = await db.execute(
            select(ContractFlowParty).where(and_(
                ContractFlowParty.contract_id == cid,
                ContractFlowParty.role == ContractFlowPartyRole.TENANT,
            ))
        )
        party = existing.scalar_one_or_none()
        if not party:
            party = ContractFlowParty(
                contract_id=cid,
                role=ContractFlowPartyRole.TENANT,
                signatory_order=1,
            )
            db.add(party)
        party.full_name = data.get("full_name")
        party.national_code = data.get("national_code")
        party.mobile = data.get("mobile")
        await db.flush()

    elif step == "dates_12":
        # تنظیم payment_branch در assumptions
        terms["assumptions"]["payment_branch"] = data.get("payment_branch", "simple")

    elif step in ("pay_14", "pay_16"):
        # پرداخت ساده - ذخیره اقساط
        if data.get("check_image_url") or data.get("check_number"):
            inst = ContractInstallment(
                contract_id=cid,
                contract_type=ContractType.LEASE,
                installment_number=1,
                amount=data.get("deposit_amount", 0),
                due_date=date.today(),
                check_image_url=data.get("check_image_url"),
                check_number=data.get("check_number"),
                check_bank=data.get("check_bank"),
            )
            db.add(inst)
            await db.flush()

    elif step in ("pay_17", "pay_27"):
        # پرداخت چندمرحله
        for i, inst_data in enumerate(data.get("installments", []), start=1):
            inst = ContractInstallment(
                contract_id=cid,
                contract_type=ContractType.LEASE,
                installment_number=i,
                amount=inst_data.get("amount", 0),
                due_date=inst_data.get("due_date", date.today()),
                check_image_url=inst_data.get("check_image_url"),
                check_number=inst_data.get("check_number"),
            )
            db.add(inst)
        # آپدیت payment branch
        branch_r = await db.execute(
            select(ContractPaymentBranch).where(and_(
                ContractPaymentBranch.contract_id == cid,
                ContractPaymentBranch.contract_type == ContractType.LEASE,
            ))
        )
        branch = branch_r.scalar_one_or_none()
        if not branch:
            branch = ContractPaymentBranch(
                contract_id=cid, contract_type=ContractType.LEASE,
                branch_type=PaymentBranchType.MULTI,
            )
            db.add(branch)
        branch.total_installments = len(data.get("installments", []))
        branch.requires_check_image = any(
            i.get("check_image_url") for i in data.get("installments", [])
        )
        await db.flush()

    elif step == "draft_19":
        contract.status = "pending_review"

    elif step == "sign_gate":
        terms["assumptions"]["sign_variant"] = data.get("sign_variant", "v31")

    elif step in ("sign_34", "sign_35", "sign_45"):
        # ثبت امضا
        party_id = data.get("party_id")
        if party_id:
            party_r = await db.execute(
                select(ContractFlowParty).where(ContractFlowParty.id == party_id)
            )
            party = party_r.scalar_one_or_none()
            if party and not party.has_signed:
                party.has_signed = True
                party.signed_at = datetime.now(timezone.utc)
                variant = SigningVariant(data.get("signing_variant", "v31"))
                db.add(ContractFlowSigning(
                    contract_id=cid,
                    party_id=party_id,
                    user_id=user.id,
                    signing_variant=variant,
                    requires_image_upload=variant == SigningVariant.V32,
                    image_upload_url=data.get("image_url"),
                    otp_verified=bool(data.get("otp_code")),
                    signed_at=datetime.now(timezone.utc),
                ))
                await db.flush()

    elif step == "success_36":
        contract.status = "signed"
        # اعلان به طرفین
        notif_svc = UserNotificationService(db)
        await notif_svc.send_contract_update(user.id, uuid.UUID(cid) if len(cid) == 36 else user.id, "signed")


@router.get("/lease-flow/{contract_id}/parties")
async def get_flow_parties(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """لیست طرفین قرارداد"""
    await _get_contract(db, contract_id, current_user.id)
    result = await db.execute(
        select(ContractFlowParty)
        .where(ContractFlowParty.contract_id == contract_id)
        .order_by(ContractFlowParty.signatory_order)
    )
    parties = result.scalars().all()
    return {
        "parties": [
            {
                "id": str(p.id), "role": p.role,
                "full_name": p.full_name, "national_code": p.national_code,
                "mobile": p.mobile, "signatory_order": p.signatory_order,
                "is_legal_entity": p.is_legal_entity,
                "company_name": p.company_name,
                "company_representative_name": p.company_representative_name,
                "has_signed": p.has_signed,
                "signed_at": p.signed_at.isoformat() if p.signed_at else None,
            }
            for p in parties
        ],
        "all_signed": all(p.has_signed for p in parties if p.is_primary_signatory),
    }


@router.get("/lease-flow/{contract_id}/installments")
async def get_flow_installments(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اقساط قرارداد"""
    await _get_contract(db, contract_id, current_user.id)
    result = await db.execute(
        select(ContractInstallment).where(and_(
            ContractInstallment.contract_id == contract_id,
            ContractInstallment.contract_type == ContractType.LEASE,
        )).order_by(ContractInstallment.installment_number)
    )
    insts = result.scalars().all()
    return {
        "installments": [
            {
                "id": str(i.id), "number": i.installment_number,
                "amount": i.amount, "due_date": str(i.due_date),
                "status": i.status, "check_number": i.check_number,
                "check_image_url": i.check_image_url,
                "paid_at": i.paid_at.isoformat() if i.paid_at else None,
            }
            for i in insts
        ],
        "total": len(insts),
    }


@router.get("/lease-flow/{contract_id}/draft")
async def get_draft(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """پیش‌نویس قرارداد - IP-19/28"""
    contract = await _get_contract(db, contract_id, current_user.id)
    terms = contract.terms_json or {}
    phases = terms.get("phases", {})

    # جمع‌آوری همه داده‌ها
    owner_data = phases.get("owner_natural") or phases.get("owner_legal") or {}
    tenant_data = phases.get("tenant") or {}
    amenities = {**phases.get("amenities_9", {}), **phases.get("specs_10", {}), **phases.get("specs_11", {})}
    dates = phases.get("dates_12", {})
    payment = phases.get("pay_14") or phases.get("pay_17") or {}

    return {
        "contract_id": contract_id,
        "status": contract.status,
        "draft": {
            "owner": owner_data,
            "tenant": tenant_data,
            "property": amenities,
            "dates": dates,
            "payment": payment,
            "payment_branch": terms.get("assumptions", {}).get("payment_branch", "simple"),
        },
        "pending_signatures": [
            {"role": "owner", "label": "امضای مالک"},
            {"role": "tenant", "label": "امضای مستاجر"},
            {"role": "agent", "label": "امضای تنظیم‌کننده"},
        ],
    }


@router.post("/lease-flow/{contract_id}/back")
async def go_back(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """بازگشت به مرحله قبل"""
    contract = await _get_contract(db, contract_id, current_user.id)
    terms = contract.terms_json or {}
    history = terms.get("history", [])

    if not history:
        raise HTTPException(status_code=400, detail="در ابتدای فلو هستید")

    prev_step = history.pop()
    terms["current_step"] = prev_step
    terms["history"] = history
    contract.terms_json = terms
    await db.flush()

    return {
        "contract_id": contract_id,
        "current_step": prev_step,
        "next_step": _resolve_next(prev_step, terms),
        "phase": STEP_PHASES.get(prev_step, 0),
    }
