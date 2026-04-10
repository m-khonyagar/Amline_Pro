import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import String, Text, Integer, Boolean, ForeignKey, JSON, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from pydantic import BaseModel
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


# ─── Pydantic schemas ─────────────────────────────────────────────────────────

class Operation(BaseModel):
    type: str           # insert | delete | replace
    position: int
    content: str = ""
    length: int = 0     # برای delete
    user_id: str
    timestamp: datetime
    version: int = 0


class OperationResult(BaseModel):
    success: bool
    new_version: int
    transformed_op: Optional[Operation] = None


# ─── OT (Operational Transformation) ─────────────────────────────────────────

def transform(op1: Operation, op2: Operation) -> Operation:
    """
    تبدیل op1 نسبت به op2 که قبلاً اعمال شده.
    پیاده‌سازی ساده OT برای insert/delete.
    """
    if op1.type == "insert" and op2.type == "insert":
        if op2.position <= op1.position:
            return op1.model_copy(update={"position": op1.position + len(op2.content)})
    elif op1.type == "insert" and op2.type == "delete":
        if op2.position < op1.position:
            return op1.model_copy(update={"position": max(op2.position, op1.position - op2.length)})
    elif op1.type == "delete" and op2.type == "insert":
        if op2.position <= op1.position:
            return op1.model_copy(update={"position": op1.position + len(op2.content)})
    elif op1.type == "delete" and op2.type == "delete":
        if op2.position < op1.position:
            return op1.model_copy(update={"position": max(op2.position, op1.position - op2.length)})
    return op1


def apply_operation(content: str, op: Operation) -> str:
    """اعمال یک operation روی محتوای سند"""
    if op.type == "insert":
        pos = min(op.position, len(content))
        return content[:pos] + op.content + content[pos:]
    elif op.type == "delete":
        pos = min(op.position, len(content))
        end = min(pos + op.length, len(content))
        return content[:pos] + content[end:]
    elif op.type == "replace":
        pos = min(op.position, len(content))
        end = min(pos + op.length, len(content))
        return content[:pos] + op.content + content[end:]
    return content


# ─── SQLAlchemy Models ────────────────────────────────────────────────────────

class Document(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "collaborative_documents"

    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, default="", nullable=False)
    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    doc_type: Mapped[str] = mapped_column(String(50), default="text", nullable=False)  # text | spreadsheet

    owner = relationship("User", foreign_keys=[owner_id])
    operations = relationship("DocumentOperation", back_populates="document", order_by="DocumentOperation.sequence")
    permissions = relationship("DocumentPermission", back_populates="document")


class DocumentOperation(Base, UUIDMixin):
    __tablename__ = "document_operations"

    document_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("collaborative_documents.id"), nullable=False, index=True)
    operation_data: Mapped[dict] = mapped_column(JSON, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    sequence: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(default=lambda: datetime.now(timezone.utc), nullable=False)

    document = relationship("Document", back_populates="operations")
    user = relationship("User", foreign_keys=[user_id])


class DocumentPermission(Base, UUIDMixin):
    __tablename__ = "document_permissions"

    document_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("collaborative_documents.id"), nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    permission: Mapped[str] = mapped_column(String(50), nullable=False)  # view | edit | admin

    __table_args__ = (UniqueConstraint("document_id", "user_id", name="uq_doc_perm"),)

    document = relationship("Document", back_populates="permissions")
    user = relationship("User", foreign_keys=[user_id])
