import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Boolean, Float, Text, ForeignKey, DateTime, Enum as SAEnum, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class AgencyStatus(str, enum.Enum):
    PENDING = "pending"
    ACTIVE = "active"
    SUSPENDED = "suspended"
    CLOSED = "closed"


class Agency(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agencies"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    registration_number: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)
    national_code: Mapped[str] = mapped_column(String(10), nullable=False)
    economic_code: Mapped[str | None] = mapped_column(String(50), nullable=True)

    # سلسله مراتب
    parent_agency_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("agencies.id"), nullable=True)
    hierarchy_level: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # اطلاعات تماس
    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    mobile: Mapped[str] = mapped_column(String(11), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    address: Mapped[str] = mapped_column(Text, nullable=False)
    province: Mapped[str | None] = mapped_column(String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)

    # وضعیت
    status: Mapped[AgencyStatus] = mapped_column(
        SAEnum(AgencyStatus, values_callable=lambda x: [e.value for e in x]),
        default=AgencyStatus.PENDING, nullable=False
    )
    commission_rate: Mapped[float] = mapped_column(Float, default=0.5, nullable=False)

    # روابط
    parent = relationship("Agency", remote_side="Agency.id", back_populates="children", foreign_keys=[parent_agency_id])
    children = relationship("Agency", back_populates="parent", foreign_keys=[parent_agency_id])
    members = relationship("AgencyMember", back_populates="agency", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_agency_parent", "parent_agency_id"),
        Index("idx_agency_status", "status"),
    )

    def __repr__(self):
        return f"<Agency {self.name} level={self.hierarchy_level}>"


class AgencyMember(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agency_members"

    agency_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("agencies.id"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    role: Mapped[str] = mapped_column(String(50), nullable=False)  # owner | manager | agent | staff
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    agency = relationship("Agency", back_populates="members")
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        UniqueConstraint("agency_id", "user_id", name="uq_agency_user"),
        Index("idx_agency_member_user", "user_id"),
    )
