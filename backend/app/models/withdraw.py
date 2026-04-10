import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import BigInteger, String, Text, DateTime, ForeignKey, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class WithdrawStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    REJECTED = "rejected"


class WithdrawRequest(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "withdraw_requests"

    consultant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sheba_number: Mapped[str] = mapped_column(String(26), nullable=False)
    status: Mapped[WithdrawStatus] = mapped_column(
        SAEnum(WithdrawStatus, values_callable=lambda x: [e.value for e in x]),
        default=WithdrawStatus.PENDING, nullable=False
    )
    processed_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    processed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    rejection_reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    bank_ref_id: Mapped[str | None] = mapped_column(String(100), nullable=True)

    consultant = relationship("User", foreign_keys=[consultant_id])
    processor = relationship("User", foreign_keys=[processed_by])

    __table_args__ = (
        Index("idx_withdraw_consultant_status", "consultant_id", "status"),
        Index("idx_withdraw_status", "status"),
    )
