import uuid
import enum
import secrets
from datetime import datetime, timezone
from sqlalchemy import String, Text, Integer, BigInteger, DateTime, ForeignKey, JSON, Boolean, Enum as SAEnum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class DiscountType(str, enum.Enum):
    PERCENTAGE = "percentage"
    FIXED_AMOUNT = "fixed_amount"


class CampaignStatus(str, enum.Enum):
    DRAFT = "draft"
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class Campaign(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "campaigns"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    discount_type: Mapped[DiscountType] = mapped_column(
        SAEnum(DiscountType, values_callable=lambda x: [e.value for e in x]), nullable=False
    )
    discount_value: Mapped[int] = mapped_column(Integer, nullable=False)
    max_discount: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    # محدودیت‌ها
    min_purchase_amount: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    max_uses: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    used_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    per_user_limit: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # زمان‌بندی
    start_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    end_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[CampaignStatus] = mapped_column(
        SAEnum(CampaignStatus, values_callable=lambda x: [e.value for e in x]),
        default=CampaignStatus.DRAFT, nullable=False
    )

    # هدف
    target_users: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    discount_code: Mapped[str | None] = mapped_column(String(50), unique=True, nullable=True)

    user_discounts = relationship("UserDiscount", back_populates="campaign")

    __table_args__ = (
        Index("idx_campaign_status", "status"),
        Index("idx_campaign_dates", "start_date", "end_date"),
    )

    @staticmethod
    def generate_code() -> str:
        return secrets.token_urlsafe(6).upper()

    def calculate_discount(self, amount: int) -> int:
        if self.discount_type == DiscountType.PERCENTAGE:
            disc = int(amount * self.discount_value / 100)
            if self.max_discount:
                disc = min(disc, self.max_discount)
            return disc
        return min(self.discount_value, amount)

    @property
    def is_active(self) -> bool:
        now = datetime.now(timezone.utc)
        return (
            self.status == CampaignStatus.ACTIVE
            and self.start_date <= now <= self.end_date
            and self.used_count < self.max_uses
        )


class UserDiscount(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "user_discounts"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    campaign_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("campaigns.id"), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    used_on_contract_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("contracts.id"), nullable=True)

    campaign = relationship("Campaign", back_populates="user_discounts")
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (UniqueConstraint("user_id", "campaign_id", name="uq_user_campaign"),)
