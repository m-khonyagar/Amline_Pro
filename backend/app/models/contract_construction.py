import uuid
import random
import string
import enum
from datetime import date, datetime, timezone
from sqlalchemy import String, Integer, Float, BigInteger, Boolean, Text, Date, DateTime, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ConstructionStatus(str, enum.Enum):
    DRAFT = "draft"
    SIGNED = "signed"
    EXCAVATION = "excavation"    # گودبرداری
    FOUNDATION = "foundation"    # فونداسیون
    STRUCTURE = "structure"      # اسکلت
    FINISHING = "finishing"      # تکمیل
    DELIVERED = "delivered"      # تحویل
    COMPLETED = "completed"


class ConstructionContract(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "construction_contracts"

    contract_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    land_owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    contractor_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    land_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("properties.id"), nullable=True)

    # مشخصات ساختمان
    building_area: Mapped[int] = mapped_column(Integer, nullable=False)
    floors_count: Mapped[int] = mapped_column(Integer, nullable=False)
    units_count: Mapped[int] = mapped_column(Integer, nullable=False)
    building_description: Mapped[str | None] = mapped_column(Text, nullable=True)

    # مشارکت
    owner_share_percent: Mapped[float] = mapped_column(Float, nullable=False)
    contractor_share_percent: Mapped[float] = mapped_column(Float, nullable=False)

    # مبالغ
    estimated_cost: Mapped[int] = mapped_column(BigInteger, nullable=False)
    final_cost: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    # زمان‌بندی
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    estimated_end_date: Mapped[date] = mapped_column(Date, nullable=False)
    actual_end_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # وضعیت ساخت
    construction_status: Mapped[ConstructionStatus] = mapped_column(
        SAEnum(ConstructionStatus, values_callable=lambda x: [e.value for e in x]),
        default=ConstructionStatus.DRAFT, nullable=False
    )
    completion_percent: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # امضا
    owner_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    contractor_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    land_owner = relationship("User", foreign_keys=[land_owner_id])
    contractor_user = relationship("User", foreign_keys=[contractor_id])
    land_prop = relationship("Property", foreign_keys=[land_id])
    phases = relationship("ConstructionPhase", back_populates="contract",
                          order_by="ConstructionPhase.phase_order", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_construction_owner", "land_owner_id"),
        Index("idx_construction_contractor", "contractor_id"),
        Index("idx_construction_status", "construction_status"),
    )

    @staticmethod
    def generate_number() -> str:
        return "CON-" + "".join(random.choices(string.digits, k=8))

    @property
    def is_fully_signed(self) -> bool:
        return self.owner_signed and self.contractor_signed

    @property
    def delay_days(self) -> int:
        if self.actual_end_date and self.estimated_end_date:
            delta = self.actual_end_date - self.estimated_end_date
            return max(0, delta.days)
        return 0


class ConstructionPhase(Base, UUIDMixin, TimestampMixin):
    """فاز پرداخت قرارداد ساخت"""
    __tablename__ = "construction_phases"

    contract_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("construction_contracts.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    phase_name: Mapped[str] = mapped_column(String(100), nullable=False)
    phase_order: Mapped[int] = mapped_column(Integer, nullable=False)
    percentage: Mapped[int] = mapped_column(Integer, nullable=False)   # درصد پیشرفت این فاز
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)    # مبلغ پرداختی در این فاز
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    requires_inspection: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    inspection_done: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    contract = relationship("ConstructionContract", back_populates="phases")

    @property
    def is_paid(self) -> bool:
        return self.paid_at is not None
