import uuid
from sqlalchemy import Float, Integer, Text, ForeignKey, Boolean, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class Rating(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "ratings"

    contract_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("contracts.id"), nullable=False)
    reviewer_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    reviewee_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    # امتیازها (1-5)
    communication_score: Mapped[float] = mapped_column(Float, nullable=False)
    professionalism_score: Mapped[float] = mapped_column(Float, nullable=False)
    expertise_score: Mapped[float] = mapped_column(Float, nullable=False)
    timeliness_score: Mapped[float] = mapped_column(Float, nullable=False)
    overall_score: Mapped[float] = mapped_column(Float, nullable=False)

    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    reviewer = relationship("User", foreign_keys=[reviewer_id])
    reviewee = relationship("User", foreign_keys=[reviewee_id])
    contract = relationship("Contract", foreign_keys=[contract_id])

    __table_args__ = (
        UniqueConstraint("contract_id", "reviewer_id", name="uq_rating_contract_reviewer"),
        Index("idx_rating_reviewee", "reviewee_id"),
    )
