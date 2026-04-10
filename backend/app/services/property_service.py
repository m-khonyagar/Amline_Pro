import uuid
from typing import Optional, List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from fastapi import HTTPException, status
from app.models.property import Property, PropertyStatus, PropertyType


class PropertyService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_property(self, owner_id: uuid.UUID, data: dict) -> Property:
        prop = Property(owner_id=owner_id, **data)
        self.db.add(prop)
        await self.db.flush()
        await self.db.refresh(prop)
        return prop

    async def _get_owned(self, property_id: uuid.UUID, owner_id: uuid.UUID) -> Property:
        result = await self.db.execute(select(Property).where(Property.id == property_id))
        prop = result.scalar_one_or_none()
        if not prop:
            raise HTTPException(status_code=404, detail="ملک یافت نشد")
        if prop.owner_id != owner_id:
            raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")
        return prop

    async def update_property(self, property_id: uuid.UUID, owner_id: uuid.UUID, data: dict) -> Property:
        prop = await self._get_owned(property_id, owner_id)
        for key, value in data.items():
            setattr(prop, key, value)
        await self.db.flush()
        await self.db.refresh(prop)
        return prop

    async def delete_property(self, property_id: uuid.UUID, owner_id: uuid.UUID) -> bool:
        prop = await self._get_owned(property_id, owner_id)
        if prop.status == PropertyStatus.RENTED:
            raise HTTPException(status_code=400, detail="ملک اجاره داده شده قابل حذف نیست")
        await self.db.delete(prop)
        await self.db.flush()
        return True

    async def list_my_properties(self, owner_id: uuid.UUID, prop_status: Optional[str] = None) -> List[Property]:
        q = select(Property).where(Property.owner_id == owner_id)
        if prop_status and prop_status != "all":
            q = q.where(Property.status == prop_status)
        result = await self.db.execute(q.order_by(Property.created_at.desc()))
        return list(result.scalars().all())

    async def add_images(self, property_id: uuid.UUID, owner_id: uuid.UUID, image_urls: List[str]) -> Property:
        prop = await self._get_owned(property_id, owner_id)
        current = list(prop.images or [])
        current.extend(image_urls)
        prop.images = current
        if not prop.main_image and image_urls:
            prop.main_image = image_urls[0]
        await self.db.flush()
        await self.db.refresh(prop)
        return prop

    async def set_main_image(self, property_id: uuid.UUID, owner_id: uuid.UUID, image_url: str) -> bool:
        prop = await self._get_owned(property_id, owner_id)
        if image_url not in (prop.images or []):
            raise HTTPException(status_code=400, detail="تصویر در لیست ملک وجود ندارد")
        prop.main_image = image_url
        await self.db.flush()
        return True

    async def search(self, city: str = None, prop_type: str = None,
                     min_area: float = None, max_rent: int = None, limit: int = 20) -> List[Property]:
        q = select(Property).where(Property.status == PropertyStatus.AVAILABLE)
        if city:
            q = q.where(Property.city == city)
        if prop_type:
            q = q.where(Property.property_type == prop_type)
        if min_area:
            q = q.where(Property.area >= min_area)
        if max_rent:
            q = q.where(Property.rent_price <= max_rent)
        result = await self.db.execute(q.limit(limit))
        return list(result.scalars().all())
