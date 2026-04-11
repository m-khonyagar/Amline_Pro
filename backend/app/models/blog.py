import uuid
from datetime import datetime, timezone
from typing import List
from sqlalchemy import String, Text, Boolean, Integer, ForeignKey, JSON, DateTime, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class BlogCategory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "blog_categories"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    icon: Mapped[str | None] = mapped_column(String(100), nullable=True)
    order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    posts = relationship("BlogPost", back_populates="category")


class BlogPost(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "blog_posts"

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    slug: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    featured_image: Mapped[str | None] = mapped_column(String(500), nullable=True)

    category_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("blog_categories.id"), nullable=True)
    author_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)

    view_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    like_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    read_time_minutes: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    comment_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    is_published: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    tags: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    meta_description: Mapped[str | None] = mapped_column(String(300), nullable=True)
    meta_title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    meta_keywords: Mapped[str | None] = mapped_column(String(500), nullable=True)
    gallery_images: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    category = relationship("BlogCategory", back_populates="posts")
    author = relationship("User", foreign_keys=[author_id])
    comments = relationship("BlogComment", back_populates="post", cascade="all, delete-orphan")

    __table_args__ = (
        Index("idx_blog_published", "is_published", "published_at"),
        Index("idx_blog_category", "category_id"),
        Index("idx_blog_author", "author_id"),
    )


class BlogComment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "blog_comments"

    post_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("blog_posts.id"), nullable=False, index=True)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    is_approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    parent_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("blog_comments.id"), nullable=True)

    post = relationship("BlogPost", back_populates="comments")
    user = relationship("User", foreign_keys=[user_id])
    replies = relationship("BlogComment", foreign_keys=[parent_id])
