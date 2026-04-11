import uuid
import enum
from sqlalchemy import String, Text, Integer, Float, Boolean, ForeignKey, JSON, Enum as SAEnum, Index
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from app.core.database import Base
from app.models.base import UUIDMixin, TimestampMixin


class PropertyType(str, enum.Enum):
    APARTMENT = "apartment"
    VILLA = "villa"
    OFFICE = "office"
    SHOP = "shop"
    LAND = "land"
    WAREHOUSE = "warehouse"


class PropertyStatus(str, enum.Enum):
    AVAILABLE = "available"
    RENTED = "rented"
    SOLD = "sold"
    INACTIVE = "inactive"


class Property(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "properties"

    owner_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    property_type: Mapped[PropertyType] = mapped_column(
        SAEnum(PropertyType, values_callable=lambda x: [e.value for e in x]),
        default=PropertyType.APARTMENT, nullable=False
    )
    status: Mapped[PropertyStatus] = mapped_column(
        SAEnum(PropertyStatus, values_callable=lambda x: [e.value for e in x]),
        default=PropertyStatus.AVAILABLE, nullable=False
    )

    # آدرس
    address: Mapped[str] = mapped_column(Text, nullable=False)
    province: Mapped[str | None] = mapped_column(String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(String(100), nullable=True)
    district: Mapped[str | None] = mapped_column(String(100), nullable=True)
    postal_code: Mapped[str | None] = mapped_column(String(10), nullable=True)

    # مشخصات
    area: Mapped[float | None] = mapped_column(Float, nullable=True)
    rooms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    floor: Mapped[int | None] = mapped_column(Integer, nullable=True)
    total_floors: Mapped[int | None] = mapped_column(Integer, nullable=True)
    year_built: Mapped[int | None] = mapped_column(Integer, nullable=True)
    parking: Mapped[bool] = mapped_column(Boolean, default=False)
    storage: Mapped[bool] = mapped_column(Boolean, default=False)
    elevator: Mapped[bool] = mapped_column(Boolean, default=False)

    # قیمت
    rent_price: Mapped[int | None] = mapped_column(nullable=True)
    deposit_price: Mapped[int | None] = mapped_column(nullable=True)
    sale_price: Mapped[int | None] = mapped_column(nullable=True)

    # تصاویر
    images: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    main_image: Mapped[str | None] = mapped_column(String(500), nullable=True)

    # توضیحات
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    features: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    # امکانات تأسیساتی
    bathroom_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    heating_system: Mapped[str | None] = mapped_column(String(100), nullable=True)   # شوفاژ، گرمایش از کف، ...
    cooling_system: Mapped[str | None] = mapped_column(String(100), nullable=True)   # کولر، اسپلیت، ...
    kitchen_type: Mapped[str | None] = mapped_column(String(100), nullable=True)     # اپن، بسته، ...
    has_water: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    has_electricity: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    has_gas: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    has_sewage: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    has_telephone: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    other_amenities: Mapped[list] = mapped_column(JSON, default=list, nullable=False)

    owner = relationship("User", foreign_keys=[owner_id])

    __table_args__ = (
        Index("idx_property_owner", "owner_id", "status"),
        Index("idx_property_city", "city", "property_type"),
    )
