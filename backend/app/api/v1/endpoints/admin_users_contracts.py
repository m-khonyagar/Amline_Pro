"""لیست و مدیریت کاربران و قراردادها — فقط ادمین"""
import uuid
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select, func, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.user import User, UserRole
from app.models.contract import Contract, ContractStatus

router = APIRouter(tags=["Admin Directory"])


# ─── Users ────────────────────────────────────────────────────────────────────

class UserAdminPatch(BaseModel):
    is_active: Optional[bool] = None
    role: Optional[UserRole] = None


@router.get("/users")
async def admin_list_users(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    role: Optional[UserRole] = None,
    active_only: Optional[bool] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(User)
    if search:
        term = f"%{search.strip()}%"
        q = q.where(or_(User.mobile.ilike(term), User.full_name.ilike(term)))
    if role is not None:
        q = q.where(User.role == role)
    if active_only is True:
        q = q.where(User.is_active.is_(True))
    if active_only is False:
        q = q.where(User.is_active.is_(False))

    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar_one()

    q = q.order_by(User.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    users = result.scalars().all()

    return {
        "items": [u.to_dict() for u in users],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit if limit else 1,
    }


@router.patch("/users/{user_id}", status_code=status.HTTP_200_OK)
async def admin_patch_user(
    user_id: uuid.UUID,
    body: UserAdminPatch,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    if user_id == current_user.id and body.is_active is False:
        raise HTTPException(status_code=400, detail="نمی‌توانید خود را غیرفعال کنید")

    u = await db.get(User, user_id)
    if not u:
        raise HTTPException(status_code=404, detail="کاربر یافت نشد")

    if body.is_active is not None:
        u.is_active = body.is_active
    if body.role is not None:
        u.role = body.role
    await db.flush()
    return u.to_dict()


# ─── Contracts ────────────────────────────────────────────────────────────────

class ContractStatusPatch(BaseModel):
    status: ContractStatus


@router.get("/contracts")
async def admin_list_contracts(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status_filter: Optional[ContractStatus] = Query(None, alias="status"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Contract)
    if status_filter is not None:
        q = q.where(Contract.status == status_filter)
    if search:
        term = f"%{search.strip()}%"
        q = q.where(or_(Contract.contract_number.ilike(term), Contract.property_address.ilike(term)))

    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar_one()

    q = q.order_by(Contract.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    rows = result.scalars().all()

    return {
        "items": [
            {
                "id": str(c.id),
                "contract_number": c.contract_number,
                "owner_id": str(c.owner_id),
                "tenant_id": str(c.tenant_id),
                "property_address": c.property_address[:200],
                "rent_amount": c.rent_amount,
                "deposit_amount": c.deposit_amount,
                "status": c.status.value if hasattr(c.status, "value") else str(c.status),
                "created_at": c.created_at.isoformat() if c.created_at else None,
            }
            for c in rows
        ],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit if limit else 1,
    }


@router.patch("/contracts/{contract_id}", status_code=status.HTTP_200_OK)
async def admin_patch_contract(
    contract_id: uuid.UUID,
    body: ContractStatusPatch,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    c = await db.get(Contract, contract_id)
    if not c:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    c.status = body.status
    await db.flush()
    return {
        "id": str(c.id),
        "contract_number": c.contract_number,
        "status": c.status.value if hasattr(c.status, "value") else str(c.status),
    }
