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


class SaleContractStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNED = "signed"
    REGISTERED = "registered"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PaymentMethod(str, enum.Enum):
    CASH = "cash"
    INSTALLMENT = "installment"
    BANK = "bank"
    MIXED = "mixed"


class SaleContract(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "sale_contracts"

    contract_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    seller_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    buyer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    property_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=True)

    # مبالغ
    total_price: Mapped[int] = mapped_column(BigInteger, nullable=False)
    deposit: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    remaining_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)

    # نحوه پرداخت
    payment_method: Mapped[PaymentMethod] = mapped_column(
        SAEnum(PaymentMethod, values_callable=lambda x: [e.value for e in x]),
        default=PaymentMethod.CASH, nullable=False
    )
    installments_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    installments_amount: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)

    # تاریخ‌ها
    contract_date: Mapped[date] = mapped_column(Date, nullable=False)
    possession_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    transfer_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # شرایط خاص
    has_mortgage: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    mortgage_amount: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    has_tenant: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    special_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)

    # وضعیت
    status: Mapped[SaleContractStatus] = mapped_column(
        SAEnum(SaleContractStatus, values_callable=lambda x: [e.value for e in x]),
        default=SaleContractStatus.DRAFT, nullable=False
    )
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    seller_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    buyer_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    seller = relationship("User", foreign_keys=[seller_id])
    buyer = relationship("User", foreign_keys=[buyer_id])
    prop = relationship("Property", foreign_keys=[property_id])

    __table_args__ = (
        Index("idx_sale_seller", "seller_id"),
        Index("idx_sale_buyer", "buyer_id"),
        Index("idx_sale_status", "status"),
    )

    @staticmethod
    def generate_number() -> str:
        return "SALE-" + "".join(random.choices(string.digits, k=8))

    @property
    def is_fully_signed(self) -> bool:
        return self.seller_signed and self.buyer_signed
