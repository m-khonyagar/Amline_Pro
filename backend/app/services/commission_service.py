"""
سرویس محاسبه کمیسیون
پشتیبانی از: نرخ پایه، تخفیف کمپین، نرخ آژانس، تقسیم کمیسیون
"""
import logging
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()

# نرخ‌های پیش‌فرض کمیسیون (درصد)
DEFAULT_RATES = {
    "rent":         0.25,   # اجاره: 0.25% از مبلغ سالانه
    "sale":         0.50,   # فروش: 0.5% از قیمت
    "presale":      0.50,   # پیش‌فروش: 0.5%
    "construction": 1.00,   # ساخت: 1%
    "exchange":     0.50,   # معاوضه: 0.5%
}


class CommissionService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def _get_system_rate(self) -> float:
        """دریافت نرخ کمیسیون از تنظیمات سیستم"""
        from app.models.setting import SystemSetting
        result = await self.db.execute(
            select(SystemSetting).where(SystemSetting.key == "commission_rate")
        )
        setting = result.scalar_one_or_none()
        if setting and isinstance(setting.value, dict):
            return float(setting.value.get("value", 0.5))
        return 0.5

    async def _get_campaign(self, discount_code: str):
        """دریافت کمپین تخفیف"""
        from app.models.campaign import Campaign, CampaignStatus
        from datetime import datetime, timezone
        result = await self.db.execute(
            select(Campaign).where(
                Campaign.discount_code == discount_code.upper(),
                Campaign.status == CampaignStatus.ACTIVE,
            )
        )
        campaign = result.scalar_one_or_none()
        if campaign and campaign.is_active:
            return campaign
        return None

    async def calculate_commission(
        self,
        contract_type: str,
        amount: int,
        is_discounted: bool = False,
        discount_code: Optional[str] = None,
        agency_rate: Optional[float] = None,
    ) -> dict:
        """
        محاسبه کمیسیون قرارداد.
        amount: مبلغ پایه (اجاره ماهانه × 12 برای اجاره، قیمت کل برای فروش)
        """
        # نرخ پایه
        base_rate = agency_rate or DEFAULT_RATES.get(contract_type, await self._get_system_rate())
        base_commission = int(amount * base_rate / 100)

        # اعمال تخفیف
        discount = 0
        discount_info = None
        if is_discounted and discount_code:
            campaign = await self._get_campaign(discount_code)
            if campaign:
                discount = campaign.calculate_discount(base_commission)
                discount_info = {
                    "campaign_id": str(campaign.id),
                    "campaign_name": campaign.name,
                    "discount_type": campaign.discount_type,
                    "discount_value": campaign.discount_value,
                }

        final_commission = max(0, base_commission - discount)

        # تقسیم کمیسیون بین طرفین (معمولاً 50/50)
        owner_share = final_commission // 2
        tenant_share = final_commission - owner_share

        return {
            "base_amount": amount,
            "commission_rate": base_rate,
            "base_commission": base_commission,
            "discount": discount,
            "discount_info": discount_info,
            "final_commission": final_commission,
            "owner_share": owner_share,
            "tenant_share": tenant_share,
            "contract_type": contract_type,
            "discount_applied": discount > 0,
        }

    async def calculate_rent_commission(
        self,
        monthly_rent: int,
        deposit: int,
        months: int = 12,
        discount_code: Optional[str] = None,
    ) -> dict:
        """
        محاسبه کمیسیون اجاره.
        فرمول استاندارد: (اجاره ماهانه × تعداد ماه × نرخ) + (ودیعه × نرخ)
        """
        rent_base = monthly_rent * months
        deposit_base = deposit

        rent_commission = int(rent_base * 0.25 / 100)
        deposit_commission = int(deposit_base * 0.125 / 100)
        base_commission = rent_commission + deposit_commission

        discount = 0
        if discount_code:
            campaign = await self._get_campaign(discount_code)
            if campaign:
                discount = campaign.calculate_discount(base_commission)

        final = max(0, base_commission - discount)

        return {
            "monthly_rent": monthly_rent,
            "deposit": deposit,
            "months": months,
            "rent_commission": rent_commission,
            "deposit_commission": deposit_commission,
            "base_commission": base_commission,
            "discount": discount,
            "final_commission": final,
            "owner_share": final // 2,
            "tenant_share": final - final // 2,
        }

    async def calculate_sale_commission(
        self,
        sale_price: int,
        agency_rate: Optional[float] = None,
        discount_code: Optional[str] = None,
    ) -> dict:
        """محاسبه کمیسیون فروش"""
        return await self.calculate_commission(
            contract_type="sale",
            amount=sale_price,
            is_discounted=bool(discount_code),
            discount_code=discount_code,
            agency_rate=agency_rate,
        )

    async def split_commission(
        self,
        total_commission: int,
        agency_share_percent: float = 50.0,
        agent_share_percent: float = 50.0,
    ) -> dict:
        """تقسیم کمیسیون بین آژانس و مشاور"""
        if abs(agency_share_percent + agent_share_percent - 100) > 0.01:
            raise ValueError("مجموع درصدها باید 100 باشد")

        agency_amount = int(total_commission * agency_share_percent / 100)
        agent_amount = total_commission - agency_amount

        return {
            "total_commission": total_commission,
            "agency_share_percent": agency_share_percent,
            "agency_amount": agency_amount,
            "agent_share_percent": agent_share_percent,
            "agent_amount": agent_amount,
        }
