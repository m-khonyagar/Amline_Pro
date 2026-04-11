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

    # فیلدهای timeline
    owner_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    owner_signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    tenant_signed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    tenant_signed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    commission_paid_owner_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    commission_paid_tenant_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expert_approved: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expert_approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expert_approved_by: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    tracking_code_issued_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    # ─── ماده 6: حقوق و تعهدات مستاجر ───────────────────────────────────────
    late_rent_penalty_per_day: Mapped[int] = mapped_column(BigInteger, default=1000000, nullable=False)
    late_rent_grace_hours: Mapped[int] = mapped_column(Integer, default=48, nullable=False)
    late_rent_termination_days: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    missed_installments_for_termination: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    late_utility_payment_months: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    allowed_usage_type: Mapped[str] = mapped_column(String(100), default="مسکونی", nullable=False)
    max_occupants_count: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    sublet_allowed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    key_handover_condition: Mapped[str | None] = mapped_column(Text, nullable=True)
    damage_responsibility: Mapped[str | None] = mapped_column(Text, nullable=True)
    recommend_video_recording: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    defect_resolution_hours: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    tenant_termination_right_weeks: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    utility_responsibility: Mapped[str] = mapped_column(String(50), default="tenant", nullable=False)
    building_charge_responsibility: Mapped[str] = mapped_column(String(50), default="tenant", nullable=False)
    sewage_responsibility: Mapped[str] = mapped_column(String(50), default="tenant", nullable=False)
    income_tax_responsibility: Mapped[str] = mapped_column(String(50), default="tenant", nullable=False)
    insurance_responsibility: Mapped[str] = mapped_column(String(50), default="tenant", nullable=False)
    goodwill_right: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    late_eviction_penalty_per_day: Mapped[int] = mapped_column(BigInteger, default=100000, nullable=False)
    eviction_penalty_offset_allowed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    new_tenant_notice_weeks: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    visit_allowed_days_per_week: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    visit_allowed_hours_start: Mapped[str] = mapped_column(String(10), default="11:00", nullable=False)
    visit_allowed_hours_end: Mapped[str] = mapped_column(String(10), default="21:00", nullable=False)
    missing_notice_penalty_weeks: Mapped[int] = mapped_column(Integer, default=2, nullable=False)

    # ─── ماده 7: حقوق و تعهدات مالک ─────────────────────────────────────────
    property_handover_condition: Mapped[str | None] = mapped_column(Text, nullable=True)
    defect_resolution_hours_owner: Mapped[int] = mapped_column(Integer, default=24, nullable=False)
    tenant_termination_right_weeks_owner: Mapped[int] = mapped_column(Integer, default=2, nullable=False)
    owner_delay_penalty_per_day: Mapped[int] = mapped_column(BigInteger, default=100000, nullable=False)
    deposit_return_deadline_days: Mapped[int] = mapped_column(Integer, default=7, nullable=False)
    deposit_return_delay_penalty_per_day: Mapped[int] = mapped_column(BigInteger, default=100000, nullable=False)
    property_tax_responsibility: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    major_repair_responsibility: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    municipality_fee_responsibility: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    rental_income_tax_responsibility: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)
    deprivation_responsibility: Mapped[str] = mapped_column(String(50), default="owner", nullable=False)

    # ─── ماده 8: حقوق و تعهدات طرفین ────────────────────────────────────────
    waive_right_of_retraction: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    waive_fraud_exception: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    waive_condition_violation_exception: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    arbitration_clause: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    arbitrator_name: Mapped[str] = mapped_column(String(255), default="تحلیل آوران املاک روز", nullable=False)
    civil_law_applicable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    tenancy_law_applicable: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    tenancy_law_year: Mapped[int] = mapped_column(Integer, default=1376, nullable=False)
    verbal_agreements_invalid: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    automatic_renewal: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    identity_verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    offset_allowed: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # ─── ماده 9: حقوق و تعهدات املاین ───────────────────────────────────────
    platform_liability_disclaimer: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    tracking_code_issuance_days: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    tracking_code_issued: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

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
