import uuid
import enum
from datetime import date, datetime, timezone
from sqlalchemy import String, Integer, BigInteger, Boolean, Date, DateTime, ForeignKey, Enum as SAEnum, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class InstallmentStatus(str, enum.Enum):
    PENDING = "pending"
    PAID = "paid"
    OVERDUE = "overdue"
    CANCELLED = "cancelled"


class ContractType(str, enum.Enum):
    """نوع قرارداد - برای یکپارچه‌سازی اقساط"""
    LEASE = "lease"               # اجاره (contract_flow_contracts)
    SALE = "sale"                 # فروش (sale_contracts)
    CONSTRUCTION = "construction" # ساخت (construction_contracts)
    PRESALE = "presale"           # پیش‌فروش (presale_contracts)
    EXCHANGE = "exchange"         # معاوضه (exchange_contracts)


class ContractInstallment(Base, UUIDMixin, TimestampMixin):
    """
    قسط قرارداد - یکپارچه برای همه انواع قرارداد.
    contract_id: شناسه قرارداد (String برای سازگاری با هر نوع)
    contract_type: نوع قرارداد
    """
    __tablename__ = "contract_installments"

    contract_id: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    contract_type: Mapped[ContractType] = mapped_column(
        SAEnum(ContractType, values_callable=lambda x: [e.value for e in x]),
        default=ContractType.LEASE, nullable=False,
    )
    installment_number: Mapped[int] = mapped_column(Integer, nullable=False)
    amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    due_date: Mapped[date] = mapped_column(Date, nullable=False)

    # پرداخت
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    paid_amount: Mapped[int | None] = mapped_column(BigInteger, nullable=True)

    # اطلاعات چک
    check_number: Mapped[str | None] = mapped_column(String(50), nullable=True)
    check_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    check_bank: Mapped[str | None] = mapped_column(String(100), nullable=True)
    check_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    # وضعیت
    status: Mapped[InstallmentStatus] = mapped_column(
        SAEnum(InstallmentStatus, values_callable=lambda x: [e.value for e in x]),
        default=InstallmentStatus.PENDING, nullable=False,
    )
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    __table_args__ = (
        UniqueConstraint("contract_id", "contract_type", "installment_number", name="uq_installment_number"),
        Index("idx_installment_due", "due_date", "status"),
        Index("idx_installment_contract", "contract_id", "contract_type"),
    )

    @property
    def is_overdue(self) -> bool:
        from datetime import date as date_type
        return self.status == InstallmentStatus.PENDING and self.due_date < date_type.today()


class PaymentBranchType(str, enum.Enum):
    SIMPLE = "simple"
    MULTI = "multi"
    CHECK = "check"
    MIXED = "mixed"


class ContractPaymentBranch(Base, UUIDMixin, TimestampMixin):
    """شاخه پرداخت - یکپارچه برای همه انواع قرارداد"""
    __tablename__ = "contract_payment_branches"

    contract_id: Mapped[str] = mapped_column(String(64), nullable=False)
    contract_type: Mapped[ContractType] = mapped_column(
        SAEnum(ContractType, values_callable=lambda x: [e.value for e in x]),
        default=ContractType.LEASE, nullable=False,
    )
    branch_type: Mapped[PaymentBranchType] = mapped_column(
        SAEnum(PaymentBranchType, values_callable=lambda x: [e.value for e in x]),
        default=PaymentBranchType.SIMPLE, nullable=False,
    )
    requires_check_image: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    total_installments: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    installment_interval_days: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    __table_args__ = (
        UniqueConstraint("contract_id", "contract_type", name="uq_payment_branch"),
        Index("idx_payment_branch_contract", "contract_id", "contract_type"),
    )
