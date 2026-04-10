"""
Contract Flow Models - مدل‌های جریان قرارداد
پشتیبانی از چند صاحب امضا (حقوقی) و امضاهای مختلف
"""
import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import (
    String, Integer, Boolean, Text, DateTime,
    ForeignKey, JSON, Enum as SAEnum, Index, UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class ContractFlowPartyRole(str, enum.Enum):
    OWNER = "owner"
    TENANT = "tenant"
    SELLER = "seller"
    BUYER = "buyer"
    GUARANTOR = "guarantor"
    WITNESS = "witness"
    AGENT = "agent"


class ContractFlowParty(Base, UUIDMixin, TimestampMixin):
    """طرف قرارداد - با پشتیبانی از چند صاحب امضا و اشخاص حقوقی"""
    __tablename__ = "contract_flow_parties"

    contract_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("contract_flow_contracts.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    role: Mapped[ContractFlowPartyRole] = mapped_column(
        SAEnum(ContractFlowPartyRole, values_callable=lambda x: [e.value for e in x]),
        nullable=False,
    )

    # اطلاعات شخص حقیقی
    full_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    national_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    mobile: Mapped[str | None] = mapped_column(String(11), nullable=True)

    # ترتیب و نوع امضا
    signatory_order: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    is_primary_signatory: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # اطلاعات شخص حقوقی (شرکت)
    is_legal_entity: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    company_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    company_registration_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    company_representative_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    company_representative_national_code: Mapped[str | None] = mapped_column(String(10), nullable=True)
    company_representative_position: Mapped[str | None] = mapped_column(String(100), nullable=True)

    has_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        Index("idx_flow_party_contract", "contract_id", "role"),
        Index("idx_flow_party_order", "contract_id", "signatory_order"),
    )


class SigningVariant(str, enum.Enum):
    V31 = "v31"   # امضای ساده
    V32 = "v32"   # امضا + تصویر
    V33 = "v33"   # امضا + کد OTP
    V45 = "v45"   # امضای دیجیتال کامل


class ContractFlowSigning(Base, UUIDMixin, TimestampMixin):
    """رکورد امضای قرارداد"""
    __tablename__ = "contract_flow_signings"

    contract_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("contract_flow_contracts.id", ondelete="CASCADE"),
        nullable=False, index=True,
    )
    party_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("contract_flow_parties.id"), nullable=True
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )

    # واریانت امضا
    signing_variant: Mapped[SigningVariant] = mapped_column(
        SAEnum(SigningVariant, values_callable=lambda x: [e.value for e in x]),
        default=SigningVariant.V31, nullable=False,
    )
    requires_image_upload: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    image_upload_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # اطلاعات امضا
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String(500), nullable=True)
    otp_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    party = relationship("ContractFlowParty", foreign_keys=[party_id])
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        Index("idx_flow_signing_contract", "contract_id"),
    )


class ContractFlowContract(Base, TimestampMixin):
    """قرارداد در جریان New Flow"""
    __tablename__ = "contract_flow_contracts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    contract_type: Mapped[str] = mapped_column(String(50), nullable=False, default="rent")
    status: Mapped[str] = mapped_column(String(50), default="draft", nullable=False)
    substate: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # مالک قرارداد
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )

    # داده‌های قرارداد (JSON برای انعطاف)
    terms_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    sla_deadlines_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    parties = relationship(
        "ContractFlowParty",
        foreign_keys="ContractFlowParty.contract_id",
        cascade="all, delete-orphan",
    )
    signings = relationship(
        "ContractFlowSigning",
        foreign_keys="ContractFlowSigning.contract_id",
        cascade="all, delete-orphan",
    )
    payment_branch = relationship(
        "ContractPaymentBranch",
        foreign_keys="ContractPaymentBranch.contract_id",
        primaryjoin="and_(ContractPaymentBranch.contract_id==ContractFlowContract.id, ContractPaymentBranch.contract_type=='lease')",
        uselist=False,
        overlaps="installments",
    )
    installments = relationship(
        "ContractInstallment",
        foreign_keys="ContractInstallment.contract_id",
        primaryjoin="and_(ContractInstallment.contract_id==ContractFlowContract.id, ContractInstallment.contract_type=='lease')",
        cascade="all, delete-orphan",
        order_by="ContractInstallment.installment_number",
        overlaps="payment_branch",
    )

    __table_args__ = (
        Index("idx_flow_contract_status", "status"),
        Index("idx_flow_contract_created_by", "created_by"),
    )
