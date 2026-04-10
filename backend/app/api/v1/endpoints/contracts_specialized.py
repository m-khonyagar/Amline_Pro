import uuid
from datetime import date, datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, func
from pydantic import BaseModel, field_validator

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.contract_sale import SaleContract, SaleContractStatus, PaymentMethod
from app.models.contract_exchange import ExchangeContract, ExchangeContractStatus
from app.models.contract_construction import ConstructionContract, ConstructionStatus
from app.models.contract_presale import PreSaleContract, PreSaleStatus
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Specialized Contracts"])


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _check_access(contract, user_id: uuid.UUID, party_fields: list[str]):
    ids = [getattr(contract, f) for f in party_fields if getattr(contract, f)]
    if user_id not in ids:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")


# ─── Sale Contract Schemas ────────────────────────────────────────────────────
class SaleContractCreate(BaseModel):
    buyer_id: uuid.UUID
    property_id: Optional[uuid.UUID] = None
    total_price: int
    deposit: int = 0
    payment_method: PaymentMethod = PaymentMethod.CASH
    installments_count: int = 0
    installments_amount: int = 0
    contract_date: date
    possession_date: Optional[date] = None
    transfer_date: Optional[date] = None
    has_mortgage: bool = False
    mortgage_amount: Optional[int] = None
    has_tenant: bool = False
    special_conditions: Optional[str] = None


class SaleContractUpdate(BaseModel):
    possession_date: Optional[date] = None
    transfer_date: Optional[date] = None
    special_conditions: Optional[str] = None
    has_mortgage: Optional[bool] = None
    mortgage_amount: Optional[int] = None


# ─── Sale Contract Endpoints ──────────────────────────────────────────────────

@router.post("/contracts/sale", status_code=status.HTTP_201_CREATED)
async def create_sale_contract(
    body: SaleContractCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    contract = SaleContract(
        contract_number=SaleContract.generate_number(),
        seller_id=current_user.id,
        buyer_id=body.buyer_id,
        property_id=body.property_id,
        total_price=body.total_price,
        deposit=body.deposit,
        remaining_amount=body.total_price - body.deposit,
        payment_method=body.payment_method,
        installments_count=body.installments_count,
        installments_amount=body.installments_amount,
        contract_date=body.contract_date,
        possession_date=body.possession_date,
        transfer_date=body.transfer_date,
        has_mortgage=body.has_mortgage,
        mortgage_amount=body.mortgage_amount,
        has_tenant=body.has_tenant,
        special_conditions=body.special_conditions,
    )
    db.add(contract)
    await db.flush()
    await db.refresh(contract)
    return {"id": str(contract.id), "contract_number": contract.contract_number, "status": contract.status}


@router.get("/contracts/sale")
async def list_sale_contracts(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(SaleContract).where(
            or_(SaleContract.seller_id == current_user.id, SaleContract.buyer_id == current_user.id)
        ).order_by(SaleContract.created_at.desc())
    )
    contracts = result.scalars().all()
    return {"contracts": [
        {"id": str(c.id), "contract_number": c.contract_number, "total_price": c.total_price,
         "status": c.status, "payment_method": c.payment_method, "contract_date": str(c.contract_date)}
        for c in contracts
    ], "total": len(contracts)}


@router.get("/contracts/sale/{contract_id}")
async def get_sale_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SaleContract).where(SaleContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["seller_id", "buyer_id"])
    return {
        "id": str(contract.id), "contract_number": contract.contract_number,
        "seller_id": str(contract.seller_id), "buyer_id": str(contract.buyer_id),
        "total_price": contract.total_price, "deposit": contract.deposit,
        "remaining_amount": contract.remaining_amount, "payment_method": contract.payment_method,
        "installments_count": contract.installments_count, "status": contract.status,
        "contract_date": str(contract.contract_date), "possession_date": str(contract.possession_date) if contract.possession_date else None,
        "has_mortgage": contract.has_mortgage, "has_tenant": contract.has_tenant,
        "seller_signed": contract.seller_signed, "buyer_signed": contract.buyer_signed,
        "is_fully_signed": contract.is_fully_signed,
    }


@router.post("/contracts/sale/{contract_id}/sign")
async def sign_sale_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SaleContract).where(SaleContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["seller_id", "buyer_id"])

    if current_user.id == contract.seller_id:
        contract.seller_signed = True
    elif current_user.id == contract.buyer_id:
        contract.buyer_signed = True

    if contract.is_fully_signed:
        contract.status = SaleContractStatus.SIGNED
        contract.signed_at = datetime.now(timezone.utc)

    await db.flush()
    return {"message": "امضا ثبت شد", "is_fully_signed": contract.is_fully_signed, "status": contract.status}


# ─── Exchange Contract Schemas ────────────────────────────────────────────────

class ExchangeContractCreate(BaseModel):
    second_party_id: uuid.UUID
    first_property_id: Optional[uuid.UUID] = None
    second_property_id: Optional[uuid.UUID] = None
    first_property_value: int
    second_property_value: int
    contract_date: date
    possession_date: Optional[date] = None
    special_conditions: Optional[str] = None


# ─── Exchange Contract Endpoints ──────────────────────────────────────────────

@router.post("/contracts/exchange", status_code=status.HTTP_201_CREATED)
async def create_exchange_contract(
    body: ExchangeContractCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    diff = abs(body.first_property_value - body.second_property_value)
    payer_id = current_user.id if body.first_property_value < body.second_property_value else body.second_party_id

    contract = ExchangeContract(
        contract_number=ExchangeContract.generate_number(),
        first_party_id=current_user.id,
        second_party_id=body.second_party_id,
        first_property_id=body.first_property_id,
        second_property_id=body.second_property_id,
        first_property_value=body.first_property_value,
        second_property_value=body.second_property_value,
        price_difference=diff,
        difference_payer_id=payer_id if diff > 0 else None,
        contract_date=body.contract_date,
        possession_date=body.possession_date,
        special_conditions=body.special_conditions,
    )
    db.add(contract)
    await db.flush()
    await db.refresh(contract)
    return {
        "id": str(contract.id), "contract_number": contract.contract_number,
        "price_difference": diff, "difference_payer_id": str(payer_id) if diff > 0 else None,
    }


@router.get("/contracts/exchange")
async def list_exchange_contracts(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ExchangeContract).where(
            or_(ExchangeContract.first_party_id == current_user.id, ExchangeContract.second_party_id == current_user.id)
        ).order_by(ExchangeContract.created_at.desc())
    )
    contracts = result.scalars().all()
    return {"contracts": [
        {"id": str(c.id), "contract_number": c.contract_number, "status": c.status,
         "price_difference": c.price_difference, "contract_date": str(c.contract_date)}
        for c in contracts
    ], "total": len(contracts)}


@router.post("/contracts/exchange/{contract_id}/sign")
async def sign_exchange_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ExchangeContract).where(ExchangeContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["first_party_id", "second_party_id"])

    if current_user.id == contract.first_party_id:
        contract.first_party_signed = True
    else:
        contract.second_party_signed = True

    if contract.is_fully_signed:
        contract.status = ExchangeContractStatus.SIGNED

    await db.flush()
    return {"message": "امضا ثبت شد", "is_fully_signed": contract.is_fully_signed}


# ─── Construction Contract Schemas ───────────────────────────────────────────

class ConstructionContractCreate(BaseModel):
    contractor_id: uuid.UUID
    land_id: Optional[uuid.UUID] = None
    building_area: int
    floors_count: int
    units_count: int
    owner_share_percent: float
    estimated_cost: int
    start_date: date
    estimated_end_date: date
    building_description: Optional[str] = None

    @field_validator("owner_share_percent")
    @classmethod
    def validate_share(cls, v: float) -> float:
        if not 0 < v < 100:
            raise ValueError("سهم مالک باید بین 0 تا 100 درصد باشد")
        return v


class ConstructionProgressUpdate(BaseModel):
    completion_percent: int
    construction_status: ConstructionStatus
    notes: Optional[str] = None


# ─── Construction Contract Endpoints ─────────────────────────────────────────

@router.post("/contracts/construction", status_code=status.HTTP_201_CREATED)
async def create_construction_contract(
    body: ConstructionContractCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    contract = ConstructionContract(
        contract_number=ConstructionContract.generate_number(),
        land_owner_id=current_user.id,
        contractor_id=body.contractor_id,
        land_id=body.land_id,
        building_area=body.building_area,
        floors_count=body.floors_count,
        units_count=body.units_count,
        owner_share_percent=body.owner_share_percent,
        contractor_share_percent=round(100 - body.owner_share_percent, 2),
        estimated_cost=body.estimated_cost,
        start_date=body.start_date,
        estimated_end_date=body.estimated_end_date,
        building_description=body.building_description,
    )
    db.add(contract)
    await db.flush()
    await db.refresh(contract)
    return {
        "id": str(contract.id), "contract_number": contract.contract_number,
        "owner_share": contract.owner_share_percent,
        "contractor_share": contract.contractor_share_percent,
    }


@router.get("/contracts/construction")
async def list_construction_contracts(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ConstructionContract).where(
            or_(ConstructionContract.land_owner_id == current_user.id, ConstructionContract.contractor_id == current_user.id)
        ).order_by(ConstructionContract.created_at.desc())
    )
    contracts = result.scalars().all()
    return {"contracts": [
        {"id": str(c.id), "contract_number": c.contract_number,
         "construction_status": c.construction_status, "completion_percent": c.completion_percent,
         "start_date": str(c.start_date), "estimated_end_date": str(c.estimated_end_date)}
        for c in contracts
    ], "total": len(contracts)}


@router.patch("/contracts/construction/{contract_id}/progress")
async def update_construction_progress(
    contract_id: uuid.UUID,
    body: ConstructionProgressUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ConstructionContract).where(ConstructionContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["land_owner_id", "contractor_id"])

    contract.completion_percent = body.completion_percent
    contract.construction_status = body.construction_status
    if body.construction_status == ConstructionStatus.DELIVERED:
        contract.actual_end_date = date.today()

    await db.flush()

    # اطلاع‌رسانی به مالک
    notif_svc = UserNotificationService(db)
    await notif_svc.send_system(
        contract.land_owner_id,
        title="پیشرفت ساخت به‌روزرسانی شد",
        body=f"پیشرفت پروژه: {body.completion_percent}% - مرحله: {body.construction_status.value}",
        data={"contract_id": str(contract_id)},
    )

    return {"message": "پیشرفت به‌روزرسانی شد", "completion_percent": contract.completion_percent}


@router.post("/contracts/construction/{contract_id}/sign")
async def sign_construction_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ConstructionContract).where(ConstructionContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["land_owner_id", "contractor_id"])

    if current_user.id == contract.land_owner_id:
        contract.owner_signed = True
    else:
        contract.contractor_signed = True

    if contract.is_fully_signed:
        contract.construction_status = ConstructionStatus.SIGNED
        contract.signed_at = datetime.now(timezone.utc)

    await db.flush()
    return {"message": "امضا ثبت شد", "is_fully_signed": contract.is_fully_signed}


# ─── Pre-sale Contract Schemas ────────────────────────────────────────────────

class PreSaleContractCreate(BaseModel):
    buyer_id: uuid.UUID
    project_id: Optional[uuid.UUID] = None
    unit_number: str
    floor_number: Optional[int] = None
    unit_area: Optional[float] = None
    total_price: int
    pre_payment: int
    installment_count: int
    installment_amount: int
    delivery_date: date
    penalty_for_delay: int = 0
    special_conditions: Optional[str] = None


# ─── Pre-sale Contract Endpoints ──────────────────────────────────────────────

@router.post("/contracts/pre-sale", status_code=status.HTTP_201_CREATED)
async def create_presale_contract(
    body: PreSaleContractCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    contract = PreSaleContract(
        contract_number=PreSaleContract.generate_number(),
        seller_id=current_user.id,
        **body.model_dump(),
    )
    db.add(contract)
    await db.flush()
    await db.refresh(contract)
    return {
        "id": str(contract.id), "contract_number": contract.contract_number,
        "unit_number": contract.unit_number, "total_price": contract.total_price,
    }


@router.get("/contracts/pre-sale")
async def list_presale_contracts(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(PreSaleContract).where(
            or_(PreSaleContract.seller_id == current_user.id, PreSaleContract.buyer_id == current_user.id)
        ).order_by(PreSaleContract.created_at.desc())
    )
    contracts = result.scalars().all()
    return {"contracts": [
        {"id": str(c.id), "contract_number": c.contract_number, "unit_number": c.unit_number,
         "total_price": c.total_price, "status": c.status, "delivery_date": str(c.delivery_date)}
        for c in contracts
    ], "total": len(contracts)}


@router.post("/contracts/pre-sale/{contract_id}/sign")
async def sign_presale_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(PreSaleContract).where(PreSaleContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    _check_access(contract, current_user.id, ["seller_id", "buyer_id"])

    if current_user.id == contract.seller_id:
        contract.seller_signed = True
    else:
        contract.buyer_signed = True

    if contract.is_fully_signed:
        contract.status = PreSaleStatus.SIGNED

    await db.flush()
    return {"message": "امضا ثبت شد", "is_fully_signed": contract.is_fully_signed}


@router.post("/contracts/pre-sale/{contract_id}/pay-installment")
async def pay_installment(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(PreSaleContract).where(PreSaleContract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract or contract.buyer_id != current_user.id:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    if contract.paid_installments >= contract.installment_count:
        raise HTTPException(status_code=400, detail="همه اقساط پرداخت شده است")

    contract.paid_installments += 1
    if contract.paid_installments == contract.installment_count:
        contract.status = PreSaleStatus.IN_PROGRESS

    await db.flush()
    return {
        "paid_installments": contract.paid_installments,
        "remaining_installments": contract.installment_count - contract.paid_installments,
        "remaining_amount": contract.remaining_amount,
    }


# ─── Summary endpoint ─────────────────────────────────────────────────────────

@router.get("/contracts/specialized/summary")
async def get_specialized_summary(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """خلاصه همه قراردادهای تخصصی کاربر"""
    uid = current_user.id

    sale_count = (await db.execute(
        select(func.count()).where(or_(SaleContract.seller_id == uid, SaleContract.buyer_id == uid))
    )).scalar_one()
    exchange_count = (await db.execute(
        select(func.count()).where(or_(ExchangeContract.first_party_id == uid, ExchangeContract.second_party_id == uid))
    )).scalar_one()
    construction_count = (await db.execute(
        select(func.count()).where(or_(ConstructionContract.land_owner_id == uid, ConstructionContract.contractor_id == uid))
    )).scalar_one()
    presale_count = (await db.execute(
        select(func.count()).where(or_(PreSaleContract.seller_id == uid, PreSaleContract.buyer_id == uid))
    )).scalar_one()

    return {
        "sale": sale_count,
        "exchange": exchange_count,
        "construction": construction_count,
        "pre_sale": presale_count,
        "total": sale_count + exchange_count + construction_count + presale_count,
    }
