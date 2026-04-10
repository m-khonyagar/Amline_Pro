import uuid
import enum
from sqlalchemy import String, Text, Integer, BigInteger, Float, ForeignKey, JSON, Enum as SAEnum, Index, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class TargetPeriod(str, enum.Enum):
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    YEARLY = "yearly"


class Target(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "targets"

    user_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True)
    agency_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), ForeignKey("agencies.id"), nullable=True)

    period: Mapped[TargetPeriod] = mapped_column(
        SAEnum(TargetPeriod, values_callable=lambda x: [e.value for e in x]), nullable=False
    )
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    quarter: Mapped[int | None] = mapped_column(Integer, nullable=True)
    month: Mapped[int | None] = mapped_column(Integer, nullable=True)

    # اهداف
    target_contracts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    target_revenue: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    target_clients: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    # دستاوردها (آپدیت خودکار توسط Celery)
    achieved_contracts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    achieved_revenue: Mapped[int] = mapped_column(BigInteger, default=0, nullable=False)
    achieved_clients: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    user = relationship("User", foreign_keys=[user_id])
    agency = relationship("Agency", foreign_keys=[agency_id])

    __table_args__ = (
        Index("idx_target_period", "year", "month", "period"),
        Index("idx_target_user", "user_id", "year"),
    )

    @property
    def contracts_pct(self) -> float:
        return round(self.achieved_contracts / max(1, self.target_contracts) * 100, 1)

    @property
    def revenue_pct(self) -> float:
        return round(self.achieved_revenue / max(1, self.target_revenue) * 100, 1)

    @property
    def clients_pct(self) -> float:
        return round(self.achieved_clients / max(1, self.target_clients) * 100, 1)

    @property
    def overall_pct(self) -> float:
        return round((self.contracts_pct + self.revenue_pct + self.clients_pct) / 3, 1)


class KPI(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "kpis"

    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    formula: Mapped[str] = mapped_column(String(500), nullable=False)
    target_value: Mapped[float] = mapped_column(Float, nullable=False)
    current_value: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    unit: Mapped[str] = mapped_column(String(50), default="", nullable=False)  # %, ریال, عدد
    visible_to: Mapped[list] = mapped_column(JSON, default=list, nullable=False)  # roles

    @property
    def achievement_pct(self) -> float:
        return round(self.current_value / max(0.001, self.target_value) * 100, 1)
