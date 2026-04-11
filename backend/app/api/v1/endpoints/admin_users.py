import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel, Field

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.user import User, UserRole
from app.models.contract import Contract, ContractStatus
from app.models.audit_log import AuditLog
from app.models.property import Property
from app.models.setting import SystemSetting

router = APIRouter(tags=["Admin Users"])


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _audit(db: AsyncSession, admin_id, action: str, resource_type: str,
                 resource_id: str = None, details: dict = None):
    log = AuditLog(user_id=admin_id, action=action, resource_type=resource_type,
                   resource_id=resource_id, details=details)
    db.add(log)


# ─── Schemas ──────────────────────────────────────────────────────────────────

class UserRoleUpdate(BaseModel):
    role: UserRole


class UserStatusUpdate(BaseModel):
    is_active: bool


class UserAdminPatch(BaseModel):
    """یک‌جا برای فرانت‌اند (AdminUsersPage)"""

    is_active: Optional[bool] = None
    role: Optional[UserRole] = None


class AdminContractStatusPatch(BaseModel):
    status: ContractStatus


def _user_row(u: User) -> dict:
    return {
        "id": str(u.id),
        "mobile": u.mobile,
        "full_name": u.full_name,
        "national_code": u.national_code,
        "role": u.role.value if hasattr(u.role, "value") else str(u.role),
        "trust_score": u.trust_score,
        "is_active": u.is_active,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    role: Optional[UserRole] = None,
    is_active: Optional[bool] = None,
    active_only: Optional[bool] = Query(None, description="فیلتر فرانت: true=فقط فعال، false=فقط غیرفعال"),
    search: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(User)
    if role:
        q = q.where(User.role == role)
    if active_only is not None:
        q = q.where(User.is_active == active_only)
    elif is_active is not None:
        q = q.where(User.is_active == is_active)
    if search:
        term = f"%{search.strip()}%"
        q = q.where(
            or_(
                User.mobile.ilike(term),
                User.full_name.ilike(term),
                User.national_code.ilike(term),
            )
        )

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(User.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    users = result.scalars().all()

    rows = [_user_row(u) for u in users]
    pages = (total + limit - 1) // limit if limit else 1
    return {
        "items": rows,
        "users": rows,
        "total": total,
        "page": page,
        "pages": pages,
    }


@router.get("/users/{user_id}")
async def get_user(
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")

    # تعداد قراردادها
    contract_count = (await db.execute(
        select(func.count()).where(or_(Contract.owner_id == user_id, Contract.tenant_id == user_id))
    )).scalar_one()

    return {
        "id": str(user.id), "mobile": user.mobile, "full_name": user.full_name,
        "national_code": user.national_code, "role": user.role.value,
        "trust_score": user.trust_score, "is_active": user.is_active,
        "bale_user_id": user.bale_user_id, "telegram_user_id": user.telegram_user_id,
        "created_at": user.created_at.isoformat(),
        "contract_count": contract_count,
    }


@router.patch("/users/{user_id}", status_code=200)
async def admin_patch_user(
    user_id: uuid.UUID,
    body: UserAdminPatch,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """به‌روزرسانی نقش و/یا وضعیت — همان انتظار AdminUsersPage"""
    if user_id == current_user.id and body.is_active is False:
        raise HTTPException(status_code=400, detail="نمی‌توانید خود را غیرفعال کنید")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")

    details: dict = {}
    if body.role is not None:
        details["old_role"] = user.role.value
        user.role = body.role
        details["new_role"] = body.role.value
    if body.is_active is not None:
        details["is_active"] = body.is_active
        user.is_active = body.is_active
    if details:
        await _audit(db, current_user.id, "admin_patch_user", "user", str(user_id), details)
    await db.flush()
    return _user_row(user)


@router.patch("/users/{user_id}/role")
async def update_user_role(
    user_id: uuid.UUID,
    body: UserRoleUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")
    old_role = user.role
    user.role = body.role
    await _audit(db, current_user.id, "update_user_role", "user", str(user_id),
                 {"old_role": old_role.value, "new_role": body.role.value})
    await db.flush()
    return {"id": str(user.id), "role": user.role}


@router.patch("/users/{user_id}/status")
async def update_user_status(
    user_id: uuid.UUID,
    body: UserStatusUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    if user_id == current_user.id and body.is_active is False:
        raise HTTPException(status_code=400, detail="نمی‌توانید خود را غیرفعال کنید")
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")
    user.is_active = body.is_active
    await _audit(db, current_user.id, "update_user_status", "user", str(user_id),
                 {"is_active": body.is_active})
    await db.flush()
    return {"id": str(user.id), "is_active": user.is_active}


@router.get("/contracts")
async def admin_list_contracts(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Optional[ContractStatus] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Contract)
    if status:
        q = q.where(Contract.status == status)
    if search:
        q = q.where(or_(
            Contract.contract_number.ilike(f"%{search}%"),
            Contract.property_address.ilike(f"%{search}%"),
            Contract.tracking_code.ilike(f"%{search}%"),
        ))

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Contract.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    contracts = result.scalars().all()

    rows = [
        {
            "id": str(c.id),
            "contract_number": c.contract_number,
            "owner_id": str(c.owner_id),
            "tenant_id": str(c.tenant_id),
            "property_address": c.property_address,
            "rent_amount": c.rent_amount,
            "deposit_amount": c.deposit_amount,
            "status": c.status.value if hasattr(c.status, "value") else str(c.status),
            "tracking_code": c.tracking_code,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        }
        for c in contracts
    ]
    pages = (total + limit - 1) // limit if limit else 1
    return {
        "items": rows,
        "contracts": rows,
        "total": total,
        "page": page,
        "pages": pages,
    }


@router.patch("/contracts/{contract_id}", status_code=200)
async def admin_patch_contract_json(
    contract_id: uuid.UUID,
    body: AdminContractStatusPatch,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """تغییر وضعیت با بدنهٔ JSON — همان انتظار AdminContractsPage"""
    result = await db.execute(select(Contract).where(Contract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")

    old_status = contract.status.value if hasattr(contract.status, "value") else str(contract.status)
    contract.status = body.status
    if body.status == ContractStatus.SIGNED and not contract.signed_at:
        contract.signed_at = datetime.now(timezone.utc)

    await _audit(
        db,
        current_user.id,
        "admin_patch_contract",
        "contract",
        str(contract_id),
        {"old_status": old_status, "new_status": body.status.value},
    )
    await db.flush()
    return {
        "id": str(contract.id),
        "contract_number": contract.contract_number,
        "status": contract.status.value if hasattr(contract.status, "value") else str(contract.status),
    }


@router.get("/contracts/{contract_id}")
async def admin_get_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Contract).where(Contract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    return {
        "id": str(contract.id), "contract_number": contract.contract_number,
        "owner_id": str(contract.owner_id), "tenant_id": str(contract.tenant_id),
        "property_address": contract.property_address, "property_area": contract.property_area,
        "property_rooms": contract.property_rooms, "rent_amount": contract.rent_amount,
        "deposit_amount": contract.deposit_amount, "commission_amount": contract.commission_amount,
        "start_date": str(contract.start_date), "end_date": str(contract.end_date),
        "status": contract.status, "tracking_code": contract.tracking_code,
        "signed_at": contract.signed_at.isoformat() if contract.signed_at else None,
        "created_at": contract.created_at.isoformat(),
    }


@router.patch("/contracts/{contract_id}/status")
async def admin_update_contract_status(
    contract_id: uuid.UUID,
    new_status: ContractStatus = Query(..., alias="status"),
    reason: Optional[str] = Query(None),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Contract).where(Contract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")

    old_status = contract.status
    contract.status = new_status
    if new_status == ContractStatus.SIGNED and not contract.signed_at:
        contract.signed_at = datetime.now(timezone.utc)

    await _audit(db, current_user.id, "update_contract_status", "contract", str(contract_id),
                 {"old_status": old_status.value, "new_status": new_status.value, "reason": reason})
    await db.flush()
    return {"id": str(contract.id), "status": contract.status, "old_status": old_status}


@router.get("/stats")
async def admin_stats(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """آمار کلی پلتفرم"""
    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    active_users = (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one()
    total_contracts = (await db.execute(select(func.count(Contract.id)))).scalar_one()
    signed_contracts = (await db.execute(
        select(func.count(Contract.id)).where(Contract.status == ContractStatus.SIGNED)
    )).scalar_one()
    total_revenue = (await db.execute(
        select(func.sum(Contract.commission_amount)).where(Contract.status != ContractStatus.DRAFT)
    )).scalar_one() or 0

    return {
        "users": {"total": total_users, "active": active_users},
        "contracts": {"total": total_contracts, "signed": signed_contracts},
        "revenue": {"total_commission": total_revenue},
    }


@router.get("/reports/summary")
async def admin_reports_summary(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """گزارش خلاصه پلتفرم برای داشبورد ادمین"""
    from app.models.support import SupportTicket, TicketStatus
    from app.models.review_queue import ReviewQueue, ReviewStatus
    from app.models.wallet import Wallet

    # کاربران
    total_users = (await db.execute(select(func.count(User.id)))).scalar_one()
    new_users_today = (await db.execute(
        select(func.count(User.id)).where(
            func.date(User.created_at) == func.current_date()
        )
    )).scalar_one()

    # قراردادها
    contracts_by_status = {}
    for s in ContractStatus:
        count = (await db.execute(
            select(func.count(Contract.id)).where(Contract.status == s)
        )).scalar_one()
        contracts_by_status[s.value] = count

    total_rent = (await db.execute(
        select(func.sum(Contract.rent_amount)).where(Contract.status == ContractStatus.SIGNED)
    )).scalar_one() or 0
    total_commission = (await db.execute(
        select(func.sum(Contract.commission_amount)).where(Contract.status != ContractStatus.DRAFT)
    )).scalar_one() or 0

    # تیکت‌های باز
    open_tickets = (await db.execute(
        select(func.count(SupportTicket.id)).where(
            SupportTicket.status.in_([TicketStatus.OPEN, TicketStatus.IN_PROGRESS])
        )
    )).scalar_one()

    # صف بررسی
    pending_reviews = (await db.execute(
        select(func.count(ReviewQueue.id)).where(ReviewQueue.status == ReviewStatus.PENDING)
    )).scalar_one()

    return {
        "users": {
            "total": total_users,
            "active": (await db.execute(select(func.count(User.id)).where(User.is_active == True))).scalar_one(),
            "new_today": new_users_today,
        },
        "contracts": {
            "by_status": contracts_by_status,
            "total": sum(contracts_by_status.values()),
            "total_rent_signed": total_rent,
            "total_commission": total_commission,
        },
        "support": {"open_tickets": open_tickets},
        "review": {"pending": pending_reviews},
    }


# ─── کد رهگیری، تایم‌لاین، امکانات ملک (ادمین) ───────────────────────────────


class CreateContractWithTrackingBody(BaseModel):
    tracking_code: str = Field(..., min_length=3, max_length=50)
    contract_type: str = Field("rent", description="rent | sale | exchange (اطلاعات تکمیلی)")


def _contract_summary(c: Contract) -> dict:
    st = c.status.value if hasattr(c.status, "value") else str(c.status)
    return {
        "id": str(c.id),
        "contract_number": c.contract_number,
        "tracking_code": c.tracking_code,
        "property_address": c.property_address[:500],
        "status": st,
        "rent_amount": c.rent_amount,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


def _contract_timeline_payload(c: Contract) -> dict:
    """مراحل کامل قرارداد با فیلدهای timeline جدید."""
    st = c.status.value if hasattr(c.status, "value") else str(c.status)

    def _s(name: str, completed: bool, dt=None) -> dict:
        return {"stage": name, "completed": completed,
                "date": dt.isoformat() if dt else None}

    timeline = [
        _s("ایجاد قرارداد", True, c.created_at),
        _s("امضای مالک", getattr(c, "owner_signed", False), getattr(c, "owner_signed_at", None)),
        _s("امضای مستاجر", getattr(c, "tenant_signed", False), getattr(c, "tenant_signed_at", None)),
        _s("پرداخت کمیسیون مالک", c.commission_paid_owner, getattr(c, "commission_paid_owner_at", None)),
        _s("پرداخت کمیسیون مستاجر", c.commission_paid_tenant, getattr(c, "commission_paid_tenant_at", None)),
        _s("تأیید کارشناس", getattr(c, "expert_approved", False), getattr(c, "expert_approved_at", None)),
        _s("صدور کد رهگیری", bool(c.tracking_code), getattr(c, "tracking_code_issued_at", None)),
        _s("فعال‌سازی", st == "active", c.activated_at),
    ]

    current_stage = next((s["stage"] for s in timeline if not s["completed"]), "تکمیل شده")
    completion_pct = round(sum(1 for s in timeline if s["completed"]) / len(timeline) * 100)

    return {
        "contract_id": str(c.id),
        "contract_number": c.contract_number,
        "status": st,
        "timeline": timeline,
        "current_stage": current_stage,
        "completion_percent": completion_pct,
    }


DEFAULT_AMENITIES = {
    "bathroom": 1,
    "heating_system": "",
    "cooling_system": "",
    "kitchen": "",
    "water": True,
    "electricity": True,
    "gas": True,
    "sewage": True,
    "telephone": False,
    "parking": False,
    "storage": False,
    "elevator": False,
    "other": "",
}


def _amenities_setting_key(property_id: uuid.UUID) -> str:
    return f"property_amenities_{property_id}"


@router.get("/contract-search")
async def search_contract_by_tracking(
    tracking_code: str = Query(..., min_length=1),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """جستجوی قرارداد با کد رهگیری"""
    tc = tracking_code.strip()
    result = await db.execute(select(Contract).where(Contract.tracking_code == tc))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="قراردادی با این کد رهگیری یافت نشد")
    return {"found": True, "contract": _contract_summary(c)}

@router.post("/contracts/create-with-tracking", status_code=201)
async def create_contract_with_tracking(
    body: CreateContractWithTrackingBody,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    tc = body.tracking_code.strip()
    dup = await db.execute(select(Contract).where(Contract.tracking_code == tc))
    if dup.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="قراردادی با این کد رهگیری از قبل وجود دارد")

    today = date.today()
    end = today + timedelta(days=365)
    c = Contract(
        contract_number=Contract.generate_contract_number(),
        owner_id=current_user.id,
        tenant_id=current_user.id,
        agency_id=None,
        property_address=f"پیش‌نویس ثبت‌شده با کد رهگیری {tc}",
        deposit_amount=0,
        rent_amount=0,
        start_date=today,
        end_date=end,
        tracking_code=tc,
        status=ContractStatus.DRAFT,
    )
    db.add(c)
    await db.flush()
    await _audit(
        db,
        current_user.id,
        "create_contract_tracking",
        "contract",
        str(c.id),
        {"tracking_code": tc, "contract_type": body.contract_type},
    )
    await db.flush()
    return {"id": str(c.id), "contract": _contract_summary(c)}


@router.get("/contracts/{contract_id}/timeline")
async def get_contract_timeline(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    c = await db.get(Contract, contract_id)
    if not c:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    return _contract_timeline_payload(c)


async def _build_amenities_dict(db: AsyncSession, property_id: uuid.UUID) -> dict:
    p = await db.get(Property, property_id)
    if not p:
        raise HTTPException(status_code=404, detail="ملک یافت نشد")

    data = {**DEFAULT_AMENITIES}
    data["parking"] = p.parking
    data["storage"] = p.storage
    data["elevator"] = p.elevator

    key = _amenities_setting_key(property_id)
    r = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    row = r.scalar_one_or_none()
    if row and isinstance(row.value, dict):
        extra = row.value.get("data") or row.value
        if isinstance(extra, dict):
            data.update(extra)
    return data


@router.get("/properties/{property_id}/amenities")
async def get_property_amenities_admin(
    property_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    return await _build_amenities_dict(db, property_id)


class PropertyAmenitiesPatch(BaseModel):
    bathroom: Optional[int] = None
    heating_system: Optional[str] = None
    cooling_system: Optional[str] = None
    kitchen: Optional[str] = None
    water: Optional[bool] = None
    electricity: Optional[bool] = None
    gas: Optional[bool] = None
    sewage: Optional[bool] = None
    telephone: Optional[bool] = None
    parking: Optional[bool] = None
    storage: Optional[bool] = None
    elevator: Optional[bool] = None
    other: Optional[str] = None


@router.patch("/properties/{property_id}/amenities", status_code=200)
async def patch_property_amenities_admin(
    property_id: uuid.UUID,
    body: PropertyAmenitiesPatch,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    p = await db.get(Property, property_id)
    if not p:
        raise HTTPException(status_code=404, detail="ملک یافت نشد")

    patch = body.model_dump(exclude_unset=True)
    if "parking" in patch:
        p.parking = patch.pop("parking")
    if "storage" in patch:
        p.storage = patch.pop("storage")
    if "elevator" in patch:
        p.elevator = patch.pop("elevator")

    key = _amenities_setting_key(property_id)
    r = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    row = r.scalar_one_or_none()
    stored = {"data": {**DEFAULT_AMENITIES}}
    if row:
        stored = row.value if isinstance(row.value, dict) else {"data": {}}
        if "data" not in stored:
            stored = {"data": stored}
    inner = stored.get("data") or {}
    inner.update({k: v for k, v in patch.items()})

    if row:
        row.value = {"data": inner}
    else:
        db.add(SystemSetting(key=key, value={"data": inner}, description="امکانات ملک (ادمین)"))

    await _audit(db, current_user.id, "update_property_amenities", "property", str(property_id), {"keys": list(inner.keys())})
    await db.flush()

    return await _build_amenities_dict(db, property_id)


@router.post("/contracts/{contract_id}/expert-approve")
async def expert_approve_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """تأیید کارشناسی قرارداد"""
    result = await db.execute(select(Contract).where(Contract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")

    contract.expert_approved = True
    contract.expert_approved_at = datetime.now(timezone.utc)
    contract.expert_approved_by = current_user.id
    await _audit(db, current_user.id, "expert_approve_contract", "contract", str(contract_id))
    await db.flush()
    return {"message": "قرارداد تأیید کارشناسی شد", "approved_at": contract.expert_approved_at.isoformat()}
