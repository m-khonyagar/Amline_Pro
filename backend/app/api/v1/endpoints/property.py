import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.property import PropertyType, PropertyStatus
from app.services.property_service import PropertyService

router = APIRouter(tags=["Properties"])


class PropertyCreate(BaseModel):
    address: str
    property_type: PropertyType = PropertyType.APARTMENT
    province: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    postal_code: Optional[str] = None
    area: Optional[float] = None
    rooms: Optional[int] = None
    floor: Optional[int] = None
    total_floors: Optional[int] = None
    year_built: Optional[int] = None
    parking: bool = False
    storage: bool = False
    elevator: bool = False
    rent_price: Optional[int] = None
    deposit_price: Optional[int] = None
    sale_price: Optional[int] = None
    description: Optional[str] = None
    features: List[str] = []


class PropertyUpdate(BaseModel):
    address: Optional[str] = None
    property_type: Optional[PropertyType] = None
    area: Optional[float] = None
    rooms: Optional[int] = None
    floor: Optional[int] = None
    parking: Optional[bool] = None
    storage: Optional[bool] = None
    elevator: Optional[bool] = None
    rent_price: Optional[int] = None
    deposit_price: Optional[int] = None
    sale_price: Optional[int] = None
    description: Optional[str] = None
    features: Optional[List[str]] = None
    status: Optional[PropertyStatus] = None


def _prop_out(p) -> dict:
    return {
        "id": str(p.id), "address": p.address, "property_type": p.property_type,
        "status": p.status, "area": p.area, "rooms": p.rooms,
        "rent_price": p.rent_price, "deposit_price": p.deposit_price,
        "main_image": p.main_image, "city": p.city, "district": p.district,
        "parking": p.parking, "elevator": p.elevator, "storage": p.storage,
        "images": p.images, "features": p.features,
        "created_at": p.created_at.isoformat(),
    }


@router.post("/properties", status_code=status.HTTP_201_CREATED)
async def create_property(
    body: PropertyCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    prop = await service.create_property(current_user.id, body.model_dump())
    return _prop_out(prop)


@router.get("/properties/my")
async def get_my_properties(
    prop_status: Optional[str] = Query(None, alias="status"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    props = await service.list_my_properties(current_user.id, prop_status)
    return {"properties": [_prop_out(p) for p in props], "total": len(props)}


@router.get("/properties/search")
async def search_properties(
    city: Optional[str] = None,
    property_type: Optional[str] = None,
    min_area: Optional[float] = None,
    max_rent: Optional[int] = None,
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    props = await service.search(city=city, prop_type=property_type, min_area=min_area, max_rent=max_rent, limit=limit)
    return {"properties": [_prop_out(p) for p in props], "total": len(props)}


@router.get("/properties/{property_id}")
async def get_property(
    property_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    prop = await service._get_owned(property_id, current_user.id)
    return _prop_out(prop)


@router.put("/properties/{property_id}")
async def update_property(
    property_id: uuid.UUID,
    body: PropertyUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    prop = await service.update_property(property_id, current_user.id, body.model_dump(exclude_unset=True))
    return _prop_out(prop)


@router.delete("/properties/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_property(
    property_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    await service.delete_property(property_id, current_user.id)


@router.post("/properties/{property_id}/images")
async def add_images(
    property_id: uuid.UUID,
    image_urls: List[str],
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """اضافه کردن URL تصاویر (آپلود فایل در مرحله بعد با S3/MinIO)"""
    service = PropertyService(db)
    prop = await service.add_images(property_id, current_user.id, image_urls)
    return {"images": prop.images, "main_image": prop.main_image}


@router.put("/properties/{property_id}/main-image")
async def set_main_image(
    property_id: uuid.UUID,
    image_url: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = PropertyService(db)
    await service.set_main_image(property_id, current_user.id, image_url)
    return {"message": "تصویر اصلی تنظیم شد"}
