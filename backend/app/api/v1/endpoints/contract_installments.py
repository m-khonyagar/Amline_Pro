import uuid
from datetime import date, datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.contract_flow import (
    ContractFlowContract, ContractFlowParty, ContractFlowSigning,
    ContractFlowPartyRole, SigningVariant,
)
from app.models.contract_installment import (
    ContractInstallment, ContractPaymentBranch,
    InstallmentStatus, PaymentBranchType,
)
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Contract Installments & Flow"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class InstallmentCreate(BaseModel):
    installment_number: int
    amount: int
    due_date: date
    check_number: Optional[str] = None
    check_bank: Optional[str] = None
    check_date: Optional[date] = None
    notes: Optional[str] = None


class InstallmentBulkCreate(BaseModel):
    total_amount: int
    count: int
    first_due_date: date
    interval_days: int = 30
    requires_check_image: bool = False


class PaymentBranchUpdate(BaseModel):
    branch_type: PaymentBranchType
    requires_check_image: bool = False
    total_installments: int = 1
    installment_interval_days: int = 30
    notes: Optional[str] = None


class PartyCreate(BaseModel):
    role: ContractFlowPartyRole
    user_id: Optional[uuid.UUID] = None
    full_name: Optional[str] = None
    national_code: Optional[str] = None
    mobile: Optional[str] = None
    signatory_order: int = 1
    is_primary_signatory: bool = True
    is_legal_entity: bool = False
    company_name: Optional[str] = None
    company_registration_number: Optional[str] = None
    company_representative_name: Optional[str] = None
    company_representative_national_code: Optional[str] = None
    company_representative_position: Optional[str] = None


class SigningRequest(BaseModel):
    signing_variant: SigningVariant = SigningVariant.V31
    otp_code: Optional[str] = None


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _get_flow_contract(db: AsyncSession, contract_id: str) -> ContractFlowContract:
    result = await db.execute(
        select(ContractFlowContract).where(ContractFlowContract.id == contract_id)
    )
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    return contract


# ─── Installments ─────────────────────────────────────────────────────────────

@router.post("/contracts/{contract_id}/installments", status_code=status.HTTP_201_CREATED)
async def add_installment(
    contract_id: str,
    body: InstallmentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اضافه کردن قسط به قرارداد"""
    await _get_flow_contract(db, contract_id)

    # بررسی تکراری نبودن شماره قسط
    existing = await db.execute(
        select(ContractInstallment).where(
            and_(ContractInstallment.contract_id == contract_id,
                 ContractInstallment.installment_number == body.installment_number)
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail=f"قسط شماره {body.installment_number} قبلاً ثبت شده است")

    installment = ContractInstallment(contract_id=contract_id, **body.model_dump())
    db.add(installment)
    await db.flush()
    await db.refresh(installment)
    return {
        "id": str(installment.id),
        "installment_number": installment.installment_number,
        "amount": installment.amount,
        "due_date": str(installment.due_date),
        "status": installment.status,
    }


@router.post("/contracts/{contract_id}/installments/bulk", status_code=status.HTTP_201_CREATED)
async def create_installments_bulk(
    contract_id: str,
    body: InstallmentBulkCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """ایجاد دسته‌ای اقساط با تقسیم خودکار مبلغ"""
    await _get_flow_contract(db, contract_id)

    from datetime import timedelta
    per_installment = body.total_amount // body.count
    remainder = body.total_amount - (per_installment * body.count)

    created = []
    for i in range(1, body.count + 1):
        amount = per_installment + (remainder if i == body.count else 0)
        due = body.first_due_date + timedelta(days=body.interval_days * (i - 1))
        inst = ContractInstallment(
            contract_id=contract_id,
            installment_number=i,
            amount=amount,
            due_date=due,
        )
        db.add(inst)
        created.append({"number": i, "amount": amount, "due_date": str(due)})

    # آپدیت payment branch
    branch_result = await db.execute(
        select(ContractPaymentBranch).where(ContractPaymentBranch.contract_id == contract_id)
    )
    branch = branch_result.scalar_one_or_none()
    if branch:
        branch.branch_type = PaymentBranchType.MULTI
        branch.total_installments = body.count
        branch.requires_check_image = body.requires_check_image
        branch.installment_interval_days = body.interval_days
    else:
        db.add(ContractPaymentBranch(
            contract_id=contract_id,
            branch_type=PaymentBranchType.MULTI,
            total_installments=body.count,
            requires_check_image=body.requires_check_image,
            installment_interval_days=body.interval_days,
        ))

    await db.flush()
    return {"created": len(created), "installments": created}


@router.get("/contracts/{contract_id}/installments")
async def list_installments(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_flow_contract(db, contract_id)
    result = await db.execute(
        select(ContractInstallment)
        .where(ContractInstallment.contract_id == contract_id)
        .order_by(ContractInstallment.installment_number)
    )
    items = result.scalars().all()
    total = sum(i.amount for i in items)
    paid = sum(i.amount for i in items if i.status == InstallmentStatus.PAID)
    return {
        "installments": [
            {
                "id": str(i.id), "number": i.installment_number,
                "amount": i.amount, "due_date": str(i.due_date),
                "status": i.status, "paid_at": i.paid_at.isoformat() if i.paid_at else None,
                "check_number": i.check_number, "check_image_url": i.check_image_url,
                "is_overdue": i.is_overdue,
            }
            for i in items
        ],
        "total_amount": total,
        "paid_amount": paid,
        "remaining_amount": total - paid,
        "count": len(items),
    }


@router.post("/contracts/{contract_id}/installments/{installment_id}/pay")
async def mark_installment_paid(
    contract_id: str,
    installment_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """ثبت پرداخت قسط"""
    result = await db.execute(
        select(ContractInstallment).where(
            and_(ContractInstallment.id == installment_id,
                 ContractInstallment.contract_id == contract_id)
        )
    )
    inst = result.scalar_one_or_none()
    if not inst:
        raise HTTPException(status_code=404, detail="قسط یافت نشد")
    if inst.status == InstallmentStatus.PAID:
        raise HTTPException(status_code=400, detail="این قسط قبلاً پرداخت شده است")

    inst.status = InstallmentStatus.PAID
    inst.paid_at = datetime.now(timezone.utc)
    inst.paid_amount = inst.amount
    await db.flush()
    return {"message": "پرداخت ثبت شد", "installment_number": inst.installment_number}


@router.post("/contracts/{contract_id}/installments/{installment_id}/check-image")
async def upload_check_image(
    contract_id: str,
    installment_id: uuid.UUID,
    image_url: str = Query(..., description="URL تصویر چک آپلود شده"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """ثبت URL تصویر چک برای قسط (آپلود فایل واقعی با S3/MinIO در مرحله بعد)"""
    result = await db.execute(
        select(ContractInstallment).where(
            and_(ContractInstallment.id == installment_id,
                 ContractInstallment.contract_id == contract_id)
        )
    )
    inst = result.scalar_one_or_none()
    if not inst:
        raise HTTPException(status_code=404, detail="قسط یافت نشد")

    inst.check_image_url = image_url
    await db.flush()
    return {"message": "تصویر چک ثبت شد", "check_image_url": image_url}


# ─── Payment Branch ───────────────────────────────────────────────────────────

@router.patch("/contracts/{contract_id}/payment-branch")
async def set_payment_branch(
    contract_id: str,
    body: PaymentBranchUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """تنظیم شاخه پرداخت (ساده/چندمرحله/چک)"""
    await _get_flow_contract(db, contract_id)

    result = await db.execute(
        select(ContractPaymentBranch).where(ContractPaymentBranch.contract_id == contract_id)
    )
    branch = result.scalar_one_or_none()

    if branch:
        for field, value in body.model_dump(exclude_unset=True).items():
            setattr(branch, field, value)
    else:
        branch = ContractPaymentBranch(contract_id=contract_id, **body.model_dump())
        db.add(branch)

    await db.flush()
    return {
        "contract_id": contract_id,
        "branch_type": branch.branch_type,
        "requires_check_image": branch.requires_check_image,
        "total_installments": branch.total_installments,
    }


@router.get("/contracts/{contract_id}/payment-branch")
async def get_payment_branch(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_flow_contract(db, contract_id)
    result = await db.execute(
        select(ContractPaymentBranch).where(ContractPaymentBranch.contract_id == contract_id)
    )
    branch = result.scalar_one_or_none()
    if not branch:
        return {"branch_type": "simple", "requires_check_image": False, "total_installments": 1}
    return {
        "branch_type": branch.branch_type,
        "requires_check_image": branch.requires_check_image,
        "total_installments": branch.total_installments,
        "installment_interval_days": branch.installment_interval_days,
        "notes": branch.notes,
    }


# ─── Parties (چند صاحب امضا) ─────────────────────────────────────────────────

@router.post("/contracts/{contract_id}/parties", status_code=status.HTTP_201_CREATED)
async def add_party(
    contract_id: str,
    body: PartyCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اضافه کردن طرف قرارداد (پشتیبانی از چند صاحب امضا و اشخاص حقوقی)"""
    await _get_flow_contract(db, contract_id)

    party = ContractFlowParty(contract_id=contract_id, **body.model_dump())
    db.add(party)
    await db.flush()
    await db.refresh(party)
    return {
        "id": str(party.id), "role": party.role,
        "signatory_order": party.signatory_order,
        "is_primary_signatory": party.is_primary_signatory,
        "is_legal_entity": party.is_legal_entity,
        "company_name": party.company_name,
        "has_signed": party.has_signed,
    }


@router.get("/contracts/{contract_id}/parties")
async def list_parties(
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    await _get_flow_contract(db, contract_id)
    result = await db.execute(
        select(ContractFlowParty)
        .where(ContractFlowParty.contract_id == contract_id)
        .order_by(ContractFlowParty.signatory_order)
    )
    parties = result.scalars().all()
    return {
        "parties": [
            {
                "id": str(p.id), "role": p.role, "full_name": p.full_name,
                "national_code": p.national_code, "mobile": p.mobile,
                "signatory_order": p.signatory_order,
                "is_primary_signatory": p.is_primary_signatory,
                "is_legal_entity": p.is_legal_entity,
                "company_name": p.company_name,
                "company_representative_name": p.company_representative_name,
                "has_signed": p.has_signed,
                "signed_at": p.signed_at.isoformat() if p.signed_at else None,
            }
            for p in parties
        ],
        "total": len(parties),
        "all_signed": all(p.has_signed for p in parties if p.is_primary_signatory),
    }


@router.post("/contracts/{contract_id}/parties/{party_id}/sign")
async def sign_as_party(
    contract_id: str,
    party_id: uuid.UUID,
    body: SigningRequest,
    request_ip: Optional[str] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """امضای قرارداد توسط طرف مشخص"""
    result = await db.execute(
        select(ContractFlowParty).where(
            and_(ContractFlowParty.id == party_id,
                 ContractFlowParty.contract_id == contract_id)
        )
    )
    party = result.scalar_one_or_none()
    if not party:
        raise HTTPException(status_code=404, detail="طرف قرارداد یافت نشد")
    if party.has_signed:
        raise HTTPException(status_code=400, detail="این طرف قبلاً امضا کرده است")

    # بررسی ترتیب امضا
    if party.signatory_order > 1:
        prev_result = await db.execute(
            select(ContractFlowParty).where(
                and_(ContractFlowParty.contract_id == contract_id,
                     ContractFlowParty.signatory_order == party.signatory_order - 1,
                     ContractFlowParty.is_primary_signatory == True)
            )
        )
        prev = prev_result.scalar_one_or_none()
        if prev and not prev.has_signed:
            raise HTTPException(
                status_code=400,
                detail=f"ابتدا باید طرف شماره {party.signatory_order - 1} امضا کند"
            )

    # ثبت امضا
    party.has_signed = True
    party.signed_at = datetime.now(timezone.utc)

    signing = ContractFlowSigning(
        contract_id=contract_id,
        party_id=party_id,
        user_id=current_user.id,
        signing_variant=body.signing_variant,
        requires_image_upload=body.signing_variant == SigningVariant.V32,
        otp_verified=body.otp_code is not None,
        signed_at=datetime.now(timezone.utc),
        ip_address=request_ip,
    )
    db.add(signing)
    await db.flush()

    # بررسی اتمام همه امضاها
    all_parties = await db.execute(
        select(ContractFlowParty).where(
            and_(ContractFlowParty.contract_id == contract_id,
                 ContractFlowParty.is_primary_signatory == True)
        )
    )
    all_signed = all(p.has_signed for p in all_parties.scalars().all())

    if all_signed:
        contract = await _get_flow_contract(db, contract_id)
        contract.status = "signed"
        await db.flush()

    return {
        "message": "امضا ثبت شد",
        "party_id": str(party_id),
        "signing_variant": body.signing_variant,
        "all_signed": all_signed,
    }
