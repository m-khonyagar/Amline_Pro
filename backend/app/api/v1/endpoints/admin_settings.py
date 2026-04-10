import uuid
from datetime import date
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_admin, get_current_active_user
from app.models.user import User
from app.models.setting import SystemSetting, DEFAULT_SETTINGS
from app.models.campaign import Campaign, UserDiscount, DiscountType, CampaignStatus
from app.services.report_service import ReportService

router = APIRouter(tags=["Admin Settings"])


# ─── System Settings ──────────────────────────────────────────────────────────

@router.get("/settings")
async def get_settings(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SystemSetting))
    settings = {s.key: {"value": s.value, "description": s.description} for s in result.scalars().all()}
    # merge با defaults
    merged = {**DEFAULT_SETTINGS, **settings}
    return {"settings": merged}


@router.put("/settings/{key}")
async def update_setting(
    key: str,
    value: dict,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
    setting = result.scalar_one_or_none()
    if setting:
        setting.value = value
        setting.updated_by = current_user.id
    else:
        setting = SystemSetting(key=key, value=value, updated_by=current_user.id)
        db.add(setting)
    await db.flush()
    return {"key": key, "value": value}


@router.post("/settings/initialize")
async def initialize_settings(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    """بارگذاری تنظیمات پیش‌فرض"""
    created = 0
    for key, meta in DEFAULT_SETTINGS.items():
        existing = await db.execute(select(SystemSetting).where(SystemSetting.key == key))
        if not existing.scalar_one_or_none():
            db.add(SystemSetting(key=key, value=meta, description=meta.get("description"), updated_by=current_user.id))
            created += 1
    await db.flush()
    return {"message": f"{created} تنظیم پیش‌فرض بارگذاری شد"}


# ─── Campaigns ────────────────────────────────────────────────────────────────

class CampaignCreate(BaseModel):
    name: str
    description: Optional[str] = None
    discount_type: DiscountType
    discount_value: int
    max_discount: Optional[int] = None
    min_purchase_amount: int = 0
    max_uses: int = 100
    per_user_limit: int = 1
    start_date: str  # ISO format
    end_date: str
    target_users: list = []
    generate_code: bool = True


@router.post("/campaigns", status_code=201)
async def create_campaign(
    body: CampaignCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    from datetime import datetime
    campaign = Campaign(
        name=body.name,
        description=body.description,
        discount_type=body.discount_type,
        discount_value=body.discount_value,
        max_discount=body.max_discount,
        min_purchase_amount=body.min_purchase_amount,
        max_uses=body.max_uses,
        per_user_limit=body.per_user_limit,
        start_date=datetime.fromisoformat(body.start_date),
        end_date=datetime.fromisoformat(body.end_date),
        target_users=body.target_users,
        discount_code=Campaign.generate_code() if body.generate_code else None,
    )
    db.add(campaign)
    await db.flush()
    await db.refresh(campaign)
    return {"id": str(campaign.id), "name": campaign.name, "discount_code": campaign.discount_code}


@router.get("/campaigns")
async def list_campaigns(
    camp_status: Optional[CampaignStatus] = Query(None, alias="status"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Campaign)
    if camp_status:
        q = q.where(Campaign.status == camp_status)
    result = await db.execute(q.order_by(Campaign.created_at.desc()))
    camps = result.scalars().all()
    return {"campaigns": [
        {"id": str(c.id), "name": c.name, "discount_type": c.discount_type,
         "discount_value": c.discount_value, "status": c.status,
         "used_count": c.used_count, "max_uses": c.max_uses,
         "discount_code": c.discount_code, "is_active": c.is_active}
        for c in camps
    ]}


@router.post("/campaigns/{campaign_id}/activate")
async def activate_campaign(
    campaign_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
    camp = result.scalar_one_or_none()
    if not camp:
        raise HTTPException(status_code=404, detail="کمپین یافت نشد")
    camp.status = CampaignStatus.ACTIVE
    await db.flush()
    return {"id": str(camp.id), "status": camp.status}


@router.post("/campaigns/validate-code")
async def validate_discount_code(
    code: str,
    amount: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اعتبارسنجی کد تخفیف"""
    result = await db.execute(select(Campaign).where(Campaign.discount_code == code.upper()))
    camp = result.scalar_one_or_none()
    if not camp or not camp.is_active:
        raise HTTPException(status_code=400, detail="کد تخفیف نامعتبر یا منقضی شده است")
    if amount < camp.min_purchase_amount:
        raise HTTPException(status_code=400, detail=f"حداقل مبلغ خرید {camp.min_purchase_amount} ریال است")

    # بررسی استفاده قبلی
    used = await db.execute(
        select(UserDiscount).where(
            UserDiscount.user_id == current_user.id,
            UserDiscount.campaign_id == camp.id,
            UserDiscount.used_at != None,
        )
    )
    if used.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="این کد تخفیف قبلاً استفاده شده است")

    discount = camp.calculate_discount(amount)
    return {
        "valid": True,
        "campaign_id": str(camp.id),
        "discount_amount": discount,
        "final_amount": amount - discount,
        "discount_type": camp.discount_type,
    }


# ─── Reports ──────────────────────────────────────────────────────────────────

@router.get("/reports/export")
async def export_report(
    report_type: str = Query(..., regex="^(contracts|users|financial|audit_logs)$"),
    start_date: date = Query(...),
    end_date: date = Query(...),
    fmt: str = Query("csv", alias="format", regex="^(csv|excel|pdf)$"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    service = ReportService(db)

    if fmt == "excel":
        content = await service.generate_excel(report_type, start_date, end_date)
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        filename = f"{report_type}_{start_date}_{end_date}.xlsx"
    elif fmt == "pdf":
        content = await service.generate_pdf(report_type, start_date, end_date)
        media_type = "application/pdf"
        filename = f"{report_type}_{start_date}_{end_date}.pdf"
    else:
        content = await service.generate_csv(report_type, start_date, end_date)
        media_type = "text/csv; charset=utf-8"
        filename = f"{report_type}_{start_date}_{end_date}.csv"

    return Response(
        content=content,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
