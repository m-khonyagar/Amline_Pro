import uuid
import random
import string
import enum
from datetime import date, datetime, timezone
from sqlalchemy import String, BigInteger, Boolean, Text, Date, DateTime, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ExchangeContractStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNED = "signed"
    DIFFERENCE_PAID = "difference_paid"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ExchangeContract(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "exchange_contracts"

    contract_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)

    # طرفین
    first_party_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    second_party_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # املاک
    first_property_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=True)
    second_property_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=True)

    # ارزش‌گذاری
    first_property_value: Mapped[int] = mapped_column(BigInteger, nullable=False)
    second_property_value: Mapped[int] = mapped_column(BigInteger, nullable=False)
    price_difference: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    difference_payer_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)

    # پرداخت تفاوت
    difference_paid: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    difference_paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # تاریخ‌ها
    contract_date: Mapped[date] = mapped_column(Date, nullable=False)
    possession_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # وضعیت
    status: Mapped[ExchangeContractStatus] = mapped_column(
        SAEnum(ExchangeContractStatus, values_callable=lambda x: [e.value for e in x]),
        default=ExchangeContractStatus.DRAFT, nullable=False
    )
    first_party_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    second_party_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    special_conditions: Mapped[str | None] = mapped_column(Text, nullable=True)

    first_party = relationship("User", foreign_keys=[first_party_id])
    second_party = relationship("User", foreign_keys=[second_party_id])
    first_prop = relationship("Property", foreign_keys=[first_property_id])
    second_prop = relationship("Property", foreign_keys=[second_property_id])

    __table_args__ = (
        Index("idx_exchange_first_party", "first_party_id"),
        Index("idx_exchange_second_party", "second_party_id"),
        Index("idx_exchange_status", "status"),
    )

    @staticmethod
    def generate_number() -> str:
        return "EXC-" + "".join(random.choices(string.digits, k=8))

    @property
    def is_fully_signed(self) -> bool:
        return self.first_party_signed and self.second_party_signed
