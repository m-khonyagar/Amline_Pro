from typing import Optional, List
from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.services.inquiry_service import InquiryService, InquiryType
from app.services.commission_service import CommissionService

router = APIRouter(tags=["Inquiries & Commission"])


# ─── Inquiry endpoints ────────────────────────────────────────────────────────

@router.get("/inquiries/contract")
async def inquiry_contract(
    contract_number: str = Query(..., description="شماره قرارداد (مثال: AML-12345678)"),
    db: AsyncSession = Depends(get_db),
):
    """استعلام وضعیت قرارداد - بدون نیاز به احراز هویت"""
    service = InquiryService(db)
    return await service.inquiry_contract(contract_number)


@router.get("/inquiries/contract/tracking")
async def inquiry_contract_tracking(
    tracking_code: str = Query(..., description="کد رهگیری قرارداد"),
    db: AsyncSession = Depends(get_db),
):
    """استعلام قرارداد با کد رهگیری"""
    service = InquiryService(db)
    return await service.inquiry_contract_by_tracking(tracking_code)


@router.get("/inquiries/check")
async def inquiry_check(
    check_number: str = Query(..., description="شماره چک"),
    sheba: Optional[str] = Query(None, description="شماره شبا (اختیاری)"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """استعلام وضعیت چک"""
    service = InquiryService(db)
    return await service.inquiry_check(check_number, sheba)


@router.get("/inquiries/document")
async def inquiry_document(
    document_id: str = Query(..., description="شناسه سند ملک"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """استعلام وضعیت سند ملک از ثبت اسناد"""
    service = InquiryService(db)
    return await service.inquiry_document(document_id)


@router.get("/inquiries/property")
async def inquiry_property(
    property_id: str = Query(..., description="شناسه ملک (UUID)"),
    db: AsyncSession = Depends(get_db),
):
    """استعلام اطلاعات ملک"""
    service = InquiryService(db)
    return await service.inquiry_property(property_id)


class BatchInquiryItem(BaseModel):
    type: InquiryType
    value: str
    sheba: Optional[str] = None


@router.post("/inquiries/batch")
async def batch_inquiry(
    items: List[BatchInquiryItem],
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """استعلام دسته‌ای - حداکثر 10 آیتم"""
    if len(items) > 10:
        raise HTTPException(status_code=400, detail="حداکثر 10 استعلام در هر درخواست")
    service = InquiryService(db)
    return await service.batch_inquiry([i.model_dump() for i in items])


# ─── Commission endpoints ─────────────────────────────────────────────────────

@router.get("/commission/calculate")
async def calculate_commission(
    contract_type: str = Query(..., description="نوع قرارداد: rent, sale, presale, construction"),
    amount: int = Query(..., gt=0, description="مبلغ پایه (ریال)"),
    discount_code: Optional[str] = Query(None, description="کد تخفیف"),
    agency_rate: Optional[float] = Query(None, description="نرخ سفارشی آژانس (درصد)"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """محاسبه کمیسیون قرارداد"""
    service = CommissionService(db)
    return await service.calculate_commission(
        contract_type=contract_type,
        amount=amount,
        is_discounted=bool(discount_code),
        discount_code=discount_code,
        agency_rate=agency_rate,
    )


@router.get("/commission/rent")
async def calculate_rent_commission(
    monthly_rent: int = Query(..., gt=0, description="اجاره ماهانه (ریال)"),
    deposit: int = Query(0, ge=0, description="ودیعه (ریال)"),
    months: int = Query(12, ge=1, le=24, description="تعداد ماه"),
    discount_code: Optional[str] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """محاسبه کمیسیون اجاره"""
    service = CommissionService(db)
    return await service.calculate_rent_commission(monthly_rent, deposit, months, discount_code)


@router.get("/commission/sale")
async def calculate_sale_commission(
    sale_price: int = Query(..., gt=0, description="قیمت فروش (ریال)"),
    agency_rate: Optional[float] = Query(None, description="نرخ سفارشی آژانس (درصد)"),
    discount_code: Optional[str] = Query(None),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """محاسبه کمیسیون فروش"""
    service = CommissionService(db)
    return await service.calculate_sale_commission(sale_price, agency_rate, discount_code)


@router.get("/commission/split")
async def split_commission(
    total_commission: int = Query(..., gt=0, description="مبلغ کل کمیسیون (ریال)"),
    agency_share: float = Query(50.0, ge=0, le=100, description="درصد سهم آژانس"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """تقسیم کمیسیون بین آژانس و مشاور"""
    service = CommissionService(db)
    return await service.split_commission(
        total_commission=total_commission,
        agency_share_percent=agency_share,
        agent_share_percent=100 - agency_share,
    )
