import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, field_validator
from app.models.user import UserRole


class UserBase(BaseModel):
    mobile: str
    national_code: Optional[str] = None
    full_name: Optional[str] = None

    @field_validator("mobile")
    @classmethod
    def validate_mobile(cls, v: str) -> str:
        if not v.startswith("09") or len(v) != 11 or not v.isdigit():
            raise ValueError("شماره موبایل معتبر نیست")
        return v


class UserCreate(UserBase):
    pass


class UserUpdate(BaseModel):
    national_code: Optional[str] = None
    full_name: Optional[str] = None
    bale_user_id: Optional[str] = None
    telegram_user_id: Optional[int] = None
    eitaa_user_id: Optional[str] = None


class UserResponse(UserBase):
    id: uuid.UUID
    role: UserRole
    trust_score: float
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserInDB(UserResponse):
    updated_at: datetime
