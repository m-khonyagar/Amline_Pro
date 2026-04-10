import uuid
import enum
from sqlalchemy import String, Boolean, Float, BigInteger, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class UserRole(str, enum.Enum):
    admin = "admin"
    agent = "agent"
    user = "user"
    moderator = "moderator"


class User(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "users"

    mobile: Mapped[str] = mapped_column(String(11), unique=True, index=True, nullable=False)
    national_code: Mapped[str | None] = mapped_column(String(10), nullable=True, index=True)
    full_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, values_callable=lambda x: [e.value for e in x]),
        default=UserRole.user,
        nullable=False
    )
    trust_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    bale_user_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telegram_user_id: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    eitaa_user_id: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    wallet = relationship("Wallet", back_populates="user", uselist=False)

    __table_args__ = (
        Index("idx_user_role_score", "role", "trust_score"),
    )

    def __repr__(self) -> str:
        return f"<User id={self.id} mobile={self.mobile} role={self.role}>"

    def to_dict(self) -> dict:
        return {
            "id": str(self.id),
            "mobile": self.mobile,
            "national_code": self.national_code,
            "full_name": self.full_name,
            "role": self.role.value,
            "trust_score": self.trust_score,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
