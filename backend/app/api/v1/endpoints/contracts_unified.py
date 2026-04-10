"""
API یکپارچه اقساط - برای همه انواع قرارداد
پشتیبانی از: lease, sale, construction, presale, exchange
"""
import uuid
from datetime import date, datetime, timezone, timedelta
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.contract_installment import (
    ContractInstallment, ContractPaymentBranch,
    InstallmentStatus, PaymentBranchType, ContractType,
)

router = APIRouter(tags=["Unified Contracts"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class InstallmentCreate(BaseModel):
    installment_number: int
    amount: int
    due_date: date
    check_number: Optional[str] = None
    check_bank: Optional[str] = None
    check_date: Optional[date] = None
    notes: Optional[str] = None


class BulkInstallmentCreate(BaseModel):
    total_amount: int
    count: int
    first_due_date: date
    interval_days: int = 30
    requires_check_image: bool = False


class PaymentBranchSet(BaseModel):
    branch_type: PaymentBranchType = PaymentBranchType.SIMPLE
    requires_check_image: bool = False
    total_installments: int = 1
    installment_interval_days: int = 30
    notes: Optional[str] = None


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _normalize_contract_id(contract_id: str) -> str:
    """تبدیل UUID به string برای ذخیره یکپارچه"""
    return str(contract_id)


async def _get_installments(db: AsyncSession, contract_id: str, contract_type: ContractType):
    result = await db.execute(
        select(ContractInstallment)
        .where(and_(
            ContractInstallment.contract_id == contract_id,
            ContractInstallment.contract_type == contract_type,
        ))
        .order_by(ContractInstallment.installment_number)
    )
    return result.scalars().all()


async def _get_branch(db: AsyncSession, contract_id: str, contract_type: ContractType):
    result = await db.execute(
        select(ContractPaymentBranch).where(and_(
            ContractPaymentBranch.contract_id == contract_id,
            ContractPaymentBranch.contract_type == contract_type,
        ))
    )
    return result.scalar_one_or_none()


def _payment_summary(installments: list) -> dict:
    total = sum(i.amount for i in installments)
    paid = sum(i.amount for i in installments if i.status == InstallmentStatus.PAID)
    overdue = [i for i in installments if i.is_overdue]
    pending = [i for i in installments if i.status == InstallmentStatus.PENDING and not i.is_overdue]
    next_due = min((i.due_date for i in pending), default=None)
    return {
        "total_amount": total,
        "paid_amount": paid,
        "remaining_amount": total - paid,
        "paid_count": sum(1 for i in installments if i.status == InstallmentStatus.PAID),
        "overdue_count": len(overdue),
        "pending_count": len(pending),
        "next_installment_due": str(next_due) if next_due else None,
    }


# ─── Unified Installment Endpoints ───────────────────────────────────────────

@router.post("/contracts/unified/{contract_type}/{contract_id}/installments",
             status_code=status.HTTP_201_CREATED)
async def add_installment_unified(
    contract_type: ContractType,
    contract_id: str,
    body: InstallmentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اضافه کردن قسط به هر نوع قراردادی"""
    cid = _normalize_contract_id(contract_id)

    existing = await db.execute(
        select(ContractInstallment).where(and_(
            ContractInstallment.contract_id == cid,
            ContractInstallment.contract_type == contract_type,
            ContractInstallment.installment_number == body.installment_number,
        ))
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail=f"قسط شماره {body.installment_number} قبلاً ثبت شده است")

    inst = ContractInstallment(contract_id=cid, contract_type=contract_type, **body.model_dump())
    db.add(inst)
    await db.flush()
    await db.refresh(inst)
    return {
        "id": str(inst.id), "installment_number": inst.installment_number,
        "amount": inst.amount, "due_date": str(inst.due_date),
        "status": inst.status, "contract_type": contract_type,
    }


@router.post("/contracts/unified/{contract_type}/{contract_id}/installments/bulk",
             status_code=status.HTTP_201_CREATED)
async def bulk_installments_unified(
    contract_type: ContractType,
    contract_id: str,
    body: BulkInstallmentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """ایجاد دسته‌ای اقساط برای هر نوع قرارداد"""
    cid = _normalize_contract_id(contract_id)
    per = body.total_amount // body.count
    remainder = body.total_amount - per * body.count

    created = []
    for i in range(1, body.count + 1):
        amount = per + (remainder if i == body.count else 0)
        due = body.first_due_date + timedelta(days=body.interval_days * (i - 1))
        inst = ContractInstallment(
            contract_id=cid, contract_type=contract_type,
            installment_number=i, amount=amount, due_date=due,
        )
        db.add(inst)
        created.append({"number": i, "amount": amount, "due_date": str(due)})

    # upsert payment branch
    branch = await _get_branch(db, cid, contract_type)
    if branch:
        branch.branch_type = PaymentBranchType.MULTI
        branch.total_installments = body.count
        branch.requires_check_image = body.requires_check_image
        branch.installment_interval_days = body.interval_days
    else:
        db.add(ContractPaymentBranch(
            contract_id=cid, contract_type=contract_type,
            branch_type=PaymentBranchType.MULTI,
            total_installments=body.count,
            requires_check_image=body.requires_check_image,
            installment_interval_days=body.interval_days,
        ))

    await db.flush()
    return {"created": len(created), "contract_type": contract_type, "installments": created}


@router.get("/contracts/unified/{contract_type}/{contract_id}/payment-status")
async def get_payment_status(
    contract_type: ContractType,
    contract_id: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """وضعیت پرداخت - یکسان برای همه قراردادها"""
    cid = _normalize_contract_id(contract_id)
    installments = await _get_installments(db, cid, contract_type)
    branch = await _get_branch(db, cid, contract_type)

    summary = _payment_summary(installments)
    summary["contract_id"] = cid
    summary["contract_type"] = contract_type
    summary["branch_type"] = branch.branch_type if branch else "simple"
    summary["requires_check_image"] = branch.requires_check_image if branch else False
    summary["installments"] = [
        {
            "id": str(i.id), "number": i.installment_number,
            "amount": i.amount, "due_date": str(i.due_date),
            "status": i.status, "paid_at": i.paid_at.isoformat() if i.paid_at else None,
            "check_number": i.check_number, "check_image_url": i.check_image_url,
            "is_overdue": i.is_overdue,
        }
        for i in installments
    ]
    return summary


@router.patch("/contracts/unified/{contract_type}/{contract_id}/payment-branch")
async def set_payment_branch_unified(
    contract_type: ContractType,
    contract_id: str,
    body: PaymentBranchSet,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """تنظیم شاخه پرداخت برای هر نوع قرارداد"""
    cid = _normalize_contract_id(contract_id)
    branch = await _get_branch(db, cid, contract_type)

    if branch:
        for field, value in body.model_dump(exclude_unset=True).items():
            setattr(branch, field, value)
    else:
        branch = ContractPaymentBranch(contract_id=cid, contract_type=contract_type, **body.model_dump())
        db.add(branch)

    await db.flush()
    return {
        "contract_id": cid, "contract_type": contract_type,
        "branch_type": branch.branch_type,
        "requires_check_image": branch.requires_check_image,
        "total_installments": branch.total_installments,
    }


@router.post("/contracts/unified/{contract_type}/{contract_id}/installments/{installment_id}/pay")
async def pay_installment_unified(
    contract_type: ContractType,
    contract_id: str,
    installment_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """پرداخت قسط - یکسان برای همه قراردادها"""
    result = await db.execute(
        select(ContractInstallment).where(and_(
            ContractInstallment.id == installment_id,
            ContractInstallment.contract_id == _normalize_contract_id(contract_id),
            ContractInstallment.contract_type == contract_type,
        ))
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
    return {"message": "پرداخت ثبت شد", "installment_number": inst.installment_number, "amount": inst.amount}


# ─── Construction Phases ──────────────────────────────────────────────────────

class PhaseCreate(BaseModel):
    phase_name: str
    phase_order: int
    percentage: int
    amount: int
    requires_inspection: bool = True
    notes: Optional[str] = None


@router.post("/contracts/construction/{contract_id}/phases", status_code=status.HTTP_201_CREATED)
async def add_construction_phase(
    contract_id: uuid.UUID,
    body: PhaseCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اضافه کردن فاز پرداخت به قرارداد ساخت"""
    from app.models.contract_construction import ConstructionPhase, ConstructionContract
    result = await db.execute(select(ConstructionContract).where(ConstructionContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد ساخت یافت نشد")

    phase = ConstructionPhase(contract_id=contract_id, **body.model_dump())
    db.add(phase)
    await db.flush()
    await db.refresh(phase)
    return {"id": str(phase.id), "phase_name": phase.phase_name, "phase_order": phase.phase_order,
            "percentage": phase.percentage, "amount": phase.amount}


@router.get("/contracts/construction/{contract_id}/phases")
async def list_construction_phases(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from app.models.contract_construction import ConstructionPhase
    result = await db.execute(
        select(ConstructionPhase)
        .where(ConstructionPhase.contract_id == contract_id)
        .order_by(ConstructionPhase.phase_order)
    )
    phases = result.scalars().all()
    total = sum(p.amount for p in phases)
    paid = sum(p.amount for p in phases if p.is_paid)
    return {
        "phases": [
            {"id": str(p.id), "phase_name": p.phase_name, "phase_order": p.phase_order,
             "percentage": p.percentage, "amount": p.amount,
             "paid_at": p.paid_at.isoformat() if p.paid_at else None,
             "requires_inspection": p.requires_inspection,
             "inspection_done": p.inspection_done, "is_paid": p.is_paid}
            for p in phases
        ],
        "total_amount": total, "paid_amount": paid, "remaining": total - paid,
    }


@router.post("/contracts/construction/{contract_id}/phases/{phase_id}/pay")
async def pay_construction_phase(
    contract_id: uuid.UUID,
    phase_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from app.models.contract_construction import ConstructionPhase
    result = await db.execute(
        select(ConstructionPhase).where(and_(
            ConstructionPhase.id == phase_id,
            ConstructionPhase.contract_id == contract_id,
        ))
    )
    phase = result.scalar_one_or_none()
    if not phase:
        raise HTTPException(status_code=404, detail="فاز یافت نشد")
    if phase.requires_inspection and not phase.inspection_done:
        raise HTTPException(status_code=400, detail="ابتدا باید بازرسی انجام شود")
    if phase.is_paid:
        raise HTTPException(status_code=400, detail="این فاز قبلاً پرداخت شده است")

    phase.paid_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "پرداخت فاز ثبت شد", "phase_name": phase.phase_name, "amount": phase.amount}


@router.post("/contracts/construction/{contract_id}/phases/{phase_id}/inspect")
async def mark_phase_inspected(
    contract_id: uuid.UUID,
    phase_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from app.models.contract_construction import ConstructionPhase
    result = await db.execute(
        select(ConstructionPhase).where(and_(
            ConstructionPhase.id == phase_id,
            ConstructionPhase.contract_id == contract_id,
        ))
    )
    phase = result.scalar_one_or_none()
    if not phase:
        raise HTTPException(status_code=404, detail="فاز یافت نشد")
    phase.inspection_done = True
    await db.flush()
    return {"message": "بازرسی تأیید شد", "phase_name": phase.phase_name}
