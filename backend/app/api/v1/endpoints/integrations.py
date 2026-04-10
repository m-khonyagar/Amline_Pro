import uuid
from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import RedirectResponse
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Optional

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.core.config import get_settings
from app.models.user import User
from app.services.contract import ContractService
from app.integrations.khodnevis import KhodnevisClient, KhodnevisError
from app.integrations.national_registry import NationalRegistryClient
from app.integrations.psp import PSPProvider, get_psp, PSPError
from app.integrations.divar import DivarClient

router = APIRouter(tags=["Integrations"])
settings = get_settings()


# ─── Khodnevis ───────────────────────────────────────────────────────────────

@router.post("/contracts/{contract_id}/tracking-code")
async def request_tracking_code(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """درخواست کد رهگیری از خودنویس"""
    service = ContractService(db)
    contract = await service.get_contract(contract_id, current_user.id)

    client = KhodnevisClient()
    try:
        result = await client.request_tracking_code({
            "contract_id": str(contract.id),
            "contract_number": contract.contract_number,
            "property_address": contract.property_address,
            "rent_amount": contract.rent_amount,
            "deposit_amount": contract.deposit_amount,
            "start_date": str(contract.start_date),
            "end_date": str(contract.end_date),
        })
    except KhodnevisError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=e.message)

    # ذخیره کد رهگیری در قرارداد
    if result.get("tracking_code"):
        contract.tracking_code = result["tracking_code"]
        await db.flush()

    return result


@router.get("/contracts/{contract_id}/tracking-status")
async def check_tracking_status(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """بررسی وضعیت کد رهگیری"""
    service = ContractService(db)
    contract = await service.get_contract(contract_id, current_user.id)

    if not contract.tracking_code:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کد رهگیری ثبت نشده است")

    client = KhodnevisClient()
    try:
        return await client.check_tracking_status(contract.tracking_code)
    except KhodnevisError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=e.message)


# ─── National Registry ────────────────────────────────────────────────────────

class NationalCodeVerifyRequest(BaseModel):
    national_code: str
    full_name: str
    father_name: Optional[str] = None


@router.post("/verify/national-code")
async def verify_national_code(
    body: NationalCodeVerifyRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """استعلام کد ملی از ثبت احوال"""
    client = NationalRegistryClient()
    result = await client.verify_national_code(body.national_code, body.full_name, body.father_name)

    # اگر تأیید شد، کد ملی کاربر رو آپدیت کن
    if result.get("valid") and not current_user.national_code:
        current_user.national_code = body.national_code
        await db.flush()

    return result


@router.post("/verify/mobile-ownership")
async def verify_mobile_ownership(
    national_code: str,
    current_user: User = Depends(get_current_active_user),
):
    """تطبیق شماره موبایل با کد ملی"""
    client = NationalRegistryClient()
    matched = await client.verify_mobile_ownership(current_user.mobile, national_code)
    return {"matched": matched, "mobile": current_user.mobile}


# ─── PSP ─────────────────────────────────────────────────────────────────────

class PaymentCreateRequest(BaseModel):
    amount: int
    provider: PSPProvider = PSPProvider.ZARINPAL
    description: str = "شارژ کیف پول"


@router.post("/payments/create")
async def create_payment(
    body: PaymentCreateRequest,
    current_user: User = Depends(get_current_active_user),
):
    """ایجاد پرداخت با PSP انتخابی"""
    if body.amount < 10000:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="حداقل مبلغ ۱۰,۰۰۰ ریال است")

    callback_url = f"{settings.app_base_url}/api/v1/integrations/payments/callback"
    psp = get_psp(body.provider)

    try:
        result = await psp.create_payment(
            amount=body.amount,
            callback_url=callback_url,
            description=body.description,
            mobile=current_user.mobile,
        )
        return {
            "authority": result.authority,
            "payment_url": result.payment_url,
            "provider": result.provider,
            "amount": body.amount,
        }
    except PSPError as e:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=e.message)


@router.get("/payments/callback")
async def payment_callback(
    authority: str,
    status_param: str = Query(alias="Status"),
    db: AsyncSession = Depends(get_db),
):
    """callback از درگاه پرداخت"""
    if status_param != "OK":
        return {"success": False, "message": "پرداخت لغو شد"}
    # TODO: verify + wallet deposit
    return {"success": True, "authority": authority, "message": "پرداخت در حال بررسی"}


@router.get("/payments/mock-redirect")
async def mock_payment_redirect(authority: str, amount: int):
    """صفحه mock پرداخت برای محیط dev"""
    if not settings.is_development:
        raise HTTPException(status_code=404)
    return {
        "mock_payment": True,
        "authority": authority,
        "amount": amount,
        "instruction": f"برای تأیید: GET /api/v1/integrations/payments/callback?authority={authority}&Status=OK",
    }


# ─── Divar ────────────────────────────────────────────────────────────────────

class DivarListingRequest(BaseModel):
    contract_id: uuid.UUID
    title: str
    description: str
    price: int
    district: str
    area: Optional[float] = None
    rooms: Optional[int] = None


@router.post("/divar/publish")
async def publish_to_divar(
    body: DivarListingRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """انتشار آگهی در دیوار"""
    service = ContractService(db)
    contract = await service.get_contract(body.contract_id, current_user.id)

    client = DivarClient()
    result = await client.publish_listing({
        "title": body.title,
        "description": body.description,
        "price": body.price,
        "district": body.district,
        "area": body.area or contract.property_area,
        "rooms": body.rooms or contract.property_rooms,
        "category": "rent",
    })
    return result


@router.get("/divar/{external_id}/status")
async def divar_listing_status(
    external_id: str,
    current_user: User = Depends(get_current_active_user),
):
    """وضعیت آگهی در دیوار"""
    client = DivarClient()
    return await client.sync_listing_status(external_id)
