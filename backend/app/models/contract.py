import uuid
import enum
import random
import string
from datetime import date, datetime
from sqlalchemy import String, Text, Float, Integer, BigInteger, Boolean, Date, DateTime, Enum as SAEnum, ForeignKey, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ContractStatus(str, enum.Enum):
    DRAFT = "draft"
    PENDING_SIGNATURES = "pending_signatures"
    SIGNED = "signed"
    ACTIVE = "active"
    TERMINATED = "terminated"
    EXPIRED = "expired"

    # Make SQLAlchemy use the value (lowercase) not the name (uppercase)
    @classmethod
    def _missing_(cls, value):
        for member in cls:
            if member.value == value or member.name == value:
                return member
        return None


class Contract(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "contracts"

    contract_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True, nullable=False)
    tenant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), index=True, nullable=False)
    agency_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    property_address: Mapped[str] = mapped_column(Text, nullable=False)
    property_area: Mapped[float | None] = mapped_column(Float, nullable=True)
    property_rooms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    deposit_amount: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    rent_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[ContractStatus] = mapped_column(
        SAEnum(ContractStatus, values_callable=lambda x: [e.value for e in x]),
        default=ContractStatus.DRAFT,
        nullable=False
    )
    commission_amount: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    commission_paid_owner: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    commission_paid_tenant: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    tracking_code: Mapped[str | None] = mapped_column(String(50), nullable=True)
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    activated_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    owner = relationship("User", foreign_keys=[owner_id])
    tenant = relationship("User", foreign_keys=[tenant_id])

    __table_args__ = (
        Index("idx_contract_owner_tenant", "owner_id", "tenant_id"),
        Index("idx_contract_status_created", "status", "created_at"),
        Index("idx_contract_tracking", "tracking_code"),
    )

    @staticmethod
    def generate_contract_number() -> str:
        suffix = "".join(random.choices(string.digits, k=8))
        return f"AML-{suffix}"

    @property
    def can_be_edited(self) -> bool:
        return self.status == ContractStatus.DRAFT

    @property
    def can_be_signed(self) -> bool:
        return self.status in (ContractStatus.DRAFT, ContractStatus.PENDING_SIGNATURES)

    @property
    def is_fully_signed(self) -> bool:
        return self.status == ContractStatus.SIGNED

    def __repr__(self) -> str:
        return f"<Contract {self.contract_number} status={self.status}>"
