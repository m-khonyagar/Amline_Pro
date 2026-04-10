import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.user import User, UserRole
from app.models.contract import Contract, ContractStatus

router = APIRouter(tags=["Admin Users"])


class UserRoleUpdate(BaseModel):
    role: UserRole


class UserStatusUpdate(BaseModel):
    is_active: bool


@router.get("/users")
async def list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    role: Optional[UserRole] = None,
    is_active: Optional[bool] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(User)
    if role:
        q = q.where(User.role == role)
    if is_active is not None:
        q = q.where(User.is_active == is_active)
    if search:
        q = q.where(or_(
            User.mobile.ilike(f"%{search}%"),
            User.full_name.ilike(f"%{search}%"),
            User.national_code.ilike(f"%{search}%"),
        ))

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(User.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    users = result.scalars().all()

    return {
        "users": [
            {
                "id": str(u.id), "mobile": u.mobile, "full_name": u.full_name,
                "national_code": u.national_code, "role": u.role,
                "trust_score": u.trust_score, "is_active": u.is_active,
                "created_at": u.created_at.isoformat(),
            }
            for u in users
        ],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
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
        "national_code": user.national_code, "role": user.role,
        "trust_score": user.trust_score, "is_active": user.is_active,
        "bale_user_id": user.bale_user_id, "telegram_user_id": user.telegram_user_id,
        "created_at": user.created_at.isoformat(),
        "contract_count": contract_count,
    }


@router.put("/users/{user_id}/role")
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
    user.role = body.role
    await db.flush()
    return {"id": str(user.id), "role": user.role}


@router.put("/users/{user_id}/status")
async def update_user_status(
    user_id: uuid.UUID,
    body: UserStatusUpdate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")
    user.is_active = body.is_active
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

    return {
        "contracts": [
            {
                "id": str(c.id), "contract_number": c.contract_number,
                "owner_id": str(c.owner_id), "tenant_id": str(c.tenant_id),
                "property_address": c.property_address,
                "rent_amount": c.rent_amount, "deposit_amount": c.deposit_amount,
                "status": c.status, "tracking_code": c.tracking_code,
                "created_at": c.created_at.isoformat(),
            }
            for c in contracts
        ],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
    }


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
