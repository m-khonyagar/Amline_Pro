import uuid
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.contract import Contract, ContractStatus

router = APIRouter(tags=["Contract Articles"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class Article6Update(BaseModel):
    late_rent_penalty_per_day: Optional[int] = None
    late_rent_grace_hours: Optional[int] = None
    late_rent_termination_days: Optional[int] = None
    missed_installments_for_termination: Optional[int] = None
    late_utility_payment_months: Optional[int] = None
    allowed_usage_type: Optional[str] = None
    max_occupants_count: Optional[int] = None
    sublet_allowed: Optional[bool] = None
    key_handover_condition: Optional[str] = None
    damage_responsibility: Optional[str] = None
    recommend_video_recording: Optional[bool] = None
    defect_resolution_hours: Optional[int] = None
    tenant_termination_right_weeks: Optional[int] = None
    utility_responsibility: Optional[str] = None
    building_charge_responsibility: Optional[str] = None
    sewage_responsibility: Optional[str] = None
    income_tax_responsibility: Optional[str] = None
    insurance_responsibility: Optional[str] = None
    goodwill_right: Optional[bool] = None
    late_eviction_penalty_per_day: Optional[int] = None
    eviction_penalty_offset_allowed: Optional[bool] = None
    new_tenant_notice_weeks: Optional[int] = None
    visit_allowed_days_per_week: Optional[int] = None
    visit_allowed_hours_start: Optional[str] = None
    visit_allowed_hours_end: Optional[str] = None
    missing_notice_penalty_weeks: Optional[int] = None


class Article7Update(BaseModel):
    property_handover_condition: Optional[str] = None
    defect_resolution_hours_owner: Optional[int] = None
    tenant_termination_right_weeks_owner: Optional[int] = None
    owner_delay_penalty_per_day: Optional[int] = None
    deposit_return_deadline_days: Optional[int] = None
    deposit_return_delay_penalty_per_day: Optional[int] = None
    property_tax_responsibility: Optional[str] = None
    major_repair_responsibility: Optional[str] = None
    municipality_fee_responsibility: Optional[str] = None
    rental_income_tax_responsibility: Optional[str] = None
    deprivation_responsibility: Optional[str] = None


class Article8Update(BaseModel):
    waive_right_of_retraction: Optional[bool] = None
    waive_fraud_exception: Optional[bool] = None
    waive_condition_violation_exception: Optional[bool] = None
    arbitration_clause: Optional[bool] = None
    arbitrator_name: Optional[str] = None
    civil_law_applicable: Optional[bool] = None
    tenancy_law_applicable: Optional[bool] = None
    tenancy_law_year: Optional[int] = None
    verbal_agreements_invalid: Optional[bool] = None
    automatic_renewal: Optional[bool] = None
    identity_verified: Optional[bool] = None
    offset_allowed: Optional[bool] = None


class Article9Update(BaseModel):
    platform_liability_disclaimer: Optional[bool] = None
    tracking_code_issuance_days: Optional[int] = None
    tracking_code_issued: Optional[bool] = None


class ArticlesUpdate(BaseModel):
    article_6: Optional[Article6Update] = None
    article_7: Optional[Article7Update] = None
    article_8: Optional[Article8Update] = None
    article_9: Optional[Article9Update] = None


# ─── Helpers ──────────────────────────────────────────────────────────────────

async def _get_contract(db: AsyncSession, contract_id: uuid.UUID, user_id: uuid.UUID) -> Contract:
    result = await db.execute(select(Contract).where(Contract.id == contract_id))
    contract = result.scalar_one_or_none()
    if not contract:
        raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
    if contract.owner_id != user_id and contract.tenant_id != user_id:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")
    return contract


# ─── Endpoints ────────────────────────────────────────────────────────────────

@router.get("/contracts/{contract_id}/articles")
async def get_contract_articles(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """دریافت تمام مواد قرارداد (ماده 1 تا 9)"""
    c = await _get_contract(db, contract_id, current_user.id)

    return {
        "contract_id": str(c.id),
        "contract_number": c.contract_number,
        "status": c.status,

        "article_1": {
            "owner_id": str(c.owner_id),
            "tenant_id": str(c.tenant_id),
        },
        "article_2": {
            "property_address": c.property_address,
            "property_area": c.property_area,
            "property_rooms": c.property_rooms,
        },
        "article_3": {
            "start_date": str(c.start_date),
            "end_date": str(c.end_date),
        },
        "article_4": {
            "deposit_amount": c.deposit_amount,
            "rent_amount": c.rent_amount,
            "commission_amount": c.commission_amount,
        },
        "article_5": {
            "signed_at": c.signed_at.isoformat() if c.signed_at else None,
            "activated_at": c.activated_at.isoformat() if c.activated_at else None,
        },
        "article_6": {
            "late_rent_penalty_per_day": c.late_rent_penalty_per_day,
            "late_rent_grace_hours": c.late_rent_grace_hours,
            "late_rent_termination_days": c.late_rent_termination_days,
            "missed_installments_for_termination": c.missed_installments_for_termination,
            "late_utility_payment_months": c.late_utility_payment_months,
            "allowed_usage_type": c.allowed_usage_type,
            "max_occupants_count": c.max_occupants_count,
            "sublet_allowed": c.sublet_allowed,
            "key_handover_condition": c.key_handover_condition,
            "damage_responsibility": c.damage_responsibility,
            "recommend_video_recording": c.recommend_video_recording,
            "defect_resolution_hours": c.defect_resolution_hours,
            "tenant_termination_right_weeks": c.tenant_termination_right_weeks,
            "utility_responsibility": c.utility_responsibility,
            "building_charge_responsibility": c.building_charge_responsibility,
            "sewage_responsibility": c.sewage_responsibility,
            "income_tax_responsibility": c.income_tax_responsibility,
            "insurance_responsibility": c.insurance_responsibility,
            "goodwill_right": c.goodwill_right,
            "late_eviction_penalty_per_day": c.late_eviction_penalty_per_day,
            "eviction_penalty_offset_allowed": c.eviction_penalty_offset_allowed,
            "new_tenant_notice_weeks": c.new_tenant_notice_weeks,
            "visit_allowed_days_per_week": c.visit_allowed_days_per_week,
            "visit_allowed_hours_start": c.visit_allowed_hours_start,
            "visit_allowed_hours_end": c.visit_allowed_hours_end,
            "missing_notice_penalty_weeks": c.missing_notice_penalty_weeks,
        },
        "article_7": {
            "property_handover_condition": c.property_handover_condition,
            "defect_resolution_hours_owner": c.defect_resolution_hours_owner,
            "tenant_termination_right_weeks_owner": c.tenant_termination_right_weeks_owner,
            "owner_delay_penalty_per_day": c.owner_delay_penalty_per_day,
            "deposit_return_deadline_days": c.deposit_return_deadline_days,
            "deposit_return_delay_penalty_per_day": c.deposit_return_delay_penalty_per_day,
            "property_tax_responsibility": c.property_tax_responsibility,
            "major_repair_responsibility": c.major_repair_responsibility,
            "municipality_fee_responsibility": c.municipality_fee_responsibility,
            "rental_income_tax_responsibility": c.rental_income_tax_responsibility,
            "deprivation_responsibility": c.deprivation_responsibility,
        },
        "article_8": {
            "waive_right_of_retraction": c.waive_right_of_retraction,
            "waive_fraud_exception": c.waive_fraud_exception,
            "waive_condition_violation_exception": c.waive_condition_violation_exception,
            "arbitration_clause": c.arbitration_clause,
            "arbitrator_name": c.arbitrator_name,
            "civil_law_applicable": c.civil_law_applicable,
            "tenancy_law_applicable": c.tenancy_law_applicable,
            "tenancy_law_year": c.tenancy_law_year,
            "verbal_agreements_invalid": c.verbal_agreements_invalid,
            "automatic_renewal": c.automatic_renewal,
            "identity_verified": c.identity_verified,
            "offset_allowed": c.offset_allowed,
        },
        "article_9": {
            "platform_liability_disclaimer": c.platform_liability_disclaimer,
            "tracking_code_issuance_days": c.tracking_code_issuance_days,
            "tracking_code_issued": c.tracking_code_issued,
            "tracking_code": c.tracking_code,
            "tracking_code_issued_at": c.tracking_code_issued_at.isoformat() if c.tracking_code_issued_at else None,
        },
    }


@router.patch("/contracts/{contract_id}/articles")
async def update_contract_articles(
    contract_id: uuid.UUID,
    body: ArticlesUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """به‌روزرسانی مواد قرارداد (فقط در حالت draft)"""
    c = await _get_contract(db, contract_id, current_user.id)
    if c.status != ContractStatus.DRAFT:
        raise HTTPException(status_code=400, detail="فقط قراردادهای پیش‌نویس قابل ویرایش هستند")

    for article in [body.article_6, body.article_7, body.article_8, body.article_9]:
        if article:
            for field, value in article.model_dump(exclude_unset=True).items():
                setattr(c, field, value)

    await db.flush()
    return {"message": "مواد قرارداد به‌روزرسانی شد", "contract_id": str(c.id)}
