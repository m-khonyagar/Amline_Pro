import uuid
from datetime import date, datetime
from typing import Optional, List
from pydantic import BaseModel
from app.models.contract import ContractStatus


class ContractBase(BaseModel):
    property_address: str
    property_area: Optional[float] = None
    property_rooms: Optional[int] = None
    deposit_amount: int = 0
    rent_amount: int
    start_date: date
    end_date: date
    commission_amount: int = 0


class ContractCreate(ContractBase):
    tenant_id: uuid.UUID
    agency_id: Optional[uuid.UUID] = None


class ContractUpdate(BaseModel):
    property_address: Optional[str] = None
    property_area: Optional[float] = None
    property_rooms: Optional[int] = None
    deposit_amount: Optional[int] = None
    rent_amount: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    commission_amount: Optional[int] = None


class ContractResponse(ContractBase):
    id: uuid.UUID
    contract_number: str
    owner_id: uuid.UUID
    tenant_id: uuid.UUID
    agency_id: Optional[uuid.UUID] = None
    status: ContractStatus
    commission_paid_owner: bool
    commission_paid_tenant: bool
    tracking_code: Optional[str] = None
    signed_at: Optional[datetime] = None
    activated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class ContractListResponse(BaseModel):
    items: List[ContractResponse]
    total: int
    next_cursor: Optional[str] = None


class ContractSignRequest(BaseModel):
    confirm: bool = True
