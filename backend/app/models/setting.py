import uuid
from sqlalchemy import String, Text, ForeignKey, JSON, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class SystemSetting(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "system_settings"

    key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    value: Mapped[dict] = mapped_column(JSON, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    updater = relationship("User", foreign_keys=[updated_by])

    __table_args__ = (Index("idx_setting_key", "key"),)


# تنظیمات پیش‌فرض
DEFAULT_SETTINGS: dict = {
    "commission_rate":            {"value": 0.5,   "description": "نرخ کمیسیون استاندارد (درصد)"},
    "max_discount_percent":       {"value": 30,    "description": "حداکثر تخفیف قابل اعمال"},
    "review_auto_approve_days":   {"value": 7,     "description": "تأیید خودکار پس از N روز"},
    "sms_retry_count":            {"value": 3,     "description": "تعداد تلاش برای ارسال SMS"},
    "maintenance_mode":           {"value": False, "description": "حالت تعمیرات"},
    "otp_ttl_seconds":            {"value": 120,   "description": "مدت اعتبار OTP (ثانیه)"},
    "max_contracts_per_user":     {"value": 50,    "description": "حداکثر قرارداد فعال هر کاربر"},
    "platform_fee_percent":       {"value": 1.0,   "description": "کارمزد پلتفرم (درصد)"},
}
