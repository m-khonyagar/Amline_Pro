import uuid
import enum
from datetime import datetime, timezone
from sqlalchemy import String, Integer, BigInteger, Boolean, DateTime, ForeignKey, Enum as SAEnum, UniqueConstraint, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class EmploymentType(str, enum.Enum):
    FULL_TIME = "full_time"
    PART_TIME = "part_time"
    CONTRACT = "contract"
    INTERN = "intern"


class Employee(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "employees"

    user_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=False)
    agency_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("agencies.id"), nullable=True)
    employee_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False)

    # اطلاعات شغلی
    position: Mapped[str] = mapped_column(String(100), nullable=False)
    department: Mapped[str] = mapped_column(String(100), nullable=False)
    employment_type: Mapped[EmploymentType] = mapped_column(
        SAEnum(EmploymentType, values_callable=lambda x: [e.value for e in x]), nullable=False
    )

    # اطلاعات مالی
    base_salary: Mapped[int] = mapped_column(BigInteger, nullable=False)
    bank_account_number: Mapped[str] = mapped_column(String(50), nullable=False)
    bank_card_number: Mapped[str | None] = mapped_column(String(16), nullable=True)
    sheba: Mapped[str] = mapped_column(String(26), nullable=False)

    # اطلاعات اضطراری
    emergency_contact: Mapped[str] = mapped_column(String(20), nullable=False)
    emergency_contact_name: Mapped[str] = mapped_column(String(255), nullable=False)

    # تاریخ‌ها
    joined_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    left_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    user = relationship("User", foreign_keys=[user_id])
    agency = relationship("Agency", foreign_keys=[agency_id])
    salaries = relationship("MonthlySalary", back_populates="employee")

    @property
    def is_active(self) -> bool:
        return self.left_at is None


class MonthlySalary(Base, UUIDMixin):
    __tablename__ = "monthly_salaries"

    employee_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=False, index=True)
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    month: Mapped[int] = mapped_column(Integer, nullable=False)

    base_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)
    bonus: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    overtime: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    deduction: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    net_amount: Mapped[int] = mapped_column(BigInteger, nullable=False)

    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    payment_receipt_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    employee = relationship("Employee", back_populates="salaries")

    __table_args__ = (
        UniqueConstraint("employee_id", "year", "month", name="uq_employee_salary_month"),
        Index("idx_salary_year_month", "year", "month"),
    )

    @property
    def gross_amount(self) -> int:
        return self.base_amount + self.bonus + self.overtime

    @property
    def is_paid(self) -> bool:
        return self.paid_at is not None
