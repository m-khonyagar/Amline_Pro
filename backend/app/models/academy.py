import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import String, Text, Integer, Boolean, DateTime, ForeignKey, JSON, Enum as SAEnum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ContentType(str, enum.Enum):
    COURSE = "course"
    ARTICLE = "article"
    VIDEO = "video"
    QUIZ = "quiz"


class DifficultyLevel(str, enum.Enum):
    BEGINNER = "beginner"
    INTERMEDIATE = "intermediate"
    ADVANCED = "advanced"


class AcademyContent(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "academy_contents"

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    content_type: Mapped[ContentType] = mapped_column(
        SAEnum(ContentType, values_callable=lambda x: [e.value for e in x]), nullable=False
    )
    difficulty: Mapped[DifficultyLevel] = mapped_column(
        SAEnum(DifficultyLevel, values_callable=lambda x: [e.value for e in x]),
        default=DifficultyLevel.BEGINNER, nullable=False
    )
    category: Mapped[str] = mapped_column(String(100), nullable=False)  # legal|marketing|negotiation|technical
    tags: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    video_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    thumbnail_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    duration_minutes: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    view_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    like_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    progress_records = relationship("ConsultantProgress", back_populates="content")

    __table_args__ = (
        Index("idx_academy_type_published", "content_type", "is_published"),
        Index("idx_academy_category", "category"),
    )


class ConsultantProgress(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "consultant_progress"

    consultant_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    content_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("academy_contents.id"), nullable=False)
    completed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    watch_seconds: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    consultant = relationship("User", foreign_keys=[consultant_id])
    content = relationship("AcademyContent", back_populates="progress_records")

    __table_args__ = (
        UniqueConstraint("consultant_id", "content_id", name="uq_consultant_content"),
        Index("idx_progress_consultant", "consultant_id"),
    )
