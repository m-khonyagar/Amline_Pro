import uuid
import random
import string
import enum
from datetime import date, datetime, timezone
from sqlalchemy import String, Integer, BigInteger, Boolean, Text, Date, DateTime, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class PreSaleStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNED = "signed"
    IN_PROGRESS = "in_progress"
    DELIVERED = "delivered"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PreSaleContract(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "presale_contracts"

    contract_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    seller_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    buyer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    project_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=True)

    unit_number: Mapped[str] = mapped_column(String(50), nullable=False)
    floor_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    unit_area: Mapped[float | None] = mapped_column(nullable=True)

    # مبالغ
    total_price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    pre_payment: Mapped[int] = mapped_column(BigInteger, nullable=False)
    installment_count: Mapped[int] = mapped_column(Integer, nullable=False)
    installment_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    paid_installments: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # زمان‌بندی
    delivery_date: Mapped[date] = mapped_column(Date, nullable=False)
    penalty_for_delay: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)

    # وضعیت
    status: Mapped[PreSaleStatus] = mapped_column(
        SAEnum(PreSaleStatus, values_callable=lambda x: [e.value for e in x]),
        default=PreSaleStatus.DRAFT, nullable=False
    )
    seller_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    buyer_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    special_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)

    seller = relationship("User", foreign_keys=[seller_id])
    buyer = relationship("User", foreign_keys=[buyer_id])
    project_prop = relationship("Property", foreign_keys=[project_id])

    __table_args__ = (
        Index("idx_presale_seller", "seller_id"),
        Index("idx_presale_buyer", "buyer_id"),
        Index("idx_presale_status", "status"),
    )

    @staticmethod
    def generate_number() -> str:
        return "PRE-" + "".join(random.choices(string.digits, k=8))

    @property
    def remaining_amount(self) -> int:
        return self.total_price - self.pre_payment - (self.paid_installments * self.installment_amount)

    @property
    def is_fully_signed(self) -> bool:
        return self.seller_signed and self.buyer_signed
