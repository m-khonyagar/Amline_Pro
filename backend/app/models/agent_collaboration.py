import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import String, Integer, Boolean, Text, DateTime, ForeignKey, JSON, Enum as SAEnum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class CollaborationType(str, enum.Enum):
    LISTING = "listing"
    REQUIREMENT = "requirement"
    CONTRACT = "contract"


class CollaborationStatus(str, enum.Enum):
    PENDING = "pending"
    ACTIVE = "active"
    COMPLETED = "completed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


class ListingVisibility(str, enum.Enum):
    PUBLIC = "public"
    AGENCY = "agency"
    TEAM = "team"
    COLLABORATORS = "collaborators"


class AgentCollaboration(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agent_collaborations"

    owner_agent_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    collaborator_agent_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    collaboration_type: Mapped[CollaborationType] = mapped_column(
        SAEnum(CollaborationType, values_callable=lambda x: [e.value for e in x]), nullable=False
    )
    item_id: Mapped[str] = mapped_column(String(255), nullable=False)

    owner_share_percent: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    collaborator_share_percent: Mapped[int] = mapped_column(Integer, default=50, nullable=False)

    status: Mapped[CollaborationStatus] = mapped_column(
        SAEnum(CollaborationStatus, values_callable=lambda x: [e.value for e in x]),
        default=CollaborationStatus.PENDING, nullable=False,
    )
    can_edit: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    can_see_client: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    message: Mapped[str | None] = mapped_column(String(500), nullable=True)

    owner_agent = relationship("User", foreign_keys=[owner_agent_id])
    collaborator_agent = relationship("User", foreign_keys=[collaborator_agent_id])

    __table_args__ = (
        Index("idx_collab_owner", "owner_agent_id", "status"),
        Index("idx_collab_collaborator", "collaborator_agent_id", "status"),
        Index("idx_collab_item", "item_id", "collaboration_type"),
    )


class AgentTeam(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agent_teams"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    leader_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    monthly_listing_quota: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    monthly_requirement_quota: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    leader = relationship("User", foreign_keys=[leader_id])
    members = relationship("TeamMember", back_populates="team", cascade="all, delete-orphan")


class TeamMember(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "team_members"

    team_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("agent_teams.id"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    role: Mapped[str] = mapped_column(String(50), default="member", nullable=False)  # leader|admin|member|viewer

    custom_listing_quota: Mapped[int | None] = mapped_column(Integer, nullable=True)
    custom_requirement_quota: Mapped[int | None] = mapped_column(Integer, nullable=True)
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    team = relationship("AgentTeam", back_populates="members")
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        UniqueConstraint("team_id", "user_id", name="uq_team_member"),
        Index("idx_team_member_user", "user_id"),
    )


class AgentQuota(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "agent_quotas"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    month: Mapped[int] = mapped_column(Integer, nullable=False)
    year: Mapped[int] = mapped_column(Integer, nullable=False)

    listing_quota: Mapped[int] = mapped_column(Integer, default=50, nullable=False)
    listing_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    requirement_quota: Mapped[int] = mapped_column(Integer, default=100, nullable=False)
    requirement_used: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        UniqueConstraint("user_id", "year", "month", name="uq_agent_quota_month"),
        Index("idx_quota_user_period", "user_id", "year", "month"),
    )

    @property
    def listing_remaining(self) -> int:
        return max(0, self.listing_quota - self.listing_used)

    @property
    def requirement_remaining(self) -> int:
        return max(0, self.requirement_quota - self.requirement_used)
