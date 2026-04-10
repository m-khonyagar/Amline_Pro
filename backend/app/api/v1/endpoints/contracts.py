import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from app.core.database import get_db
from app.core.deps import get_current_active_user, get_redis
from app.models.user import User
from app.models.contract import ContractStatus
from app.schemas.contract import ContractCreate, ContractUpdate, ContractResponse, ContractListResponse, ContractSignRequest
from app.services.contract import ContractService

router = APIRouter()


def get_contract_service(
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
) -> ContractService:
    return ContractService(db, redis)


@router.post("", response_model=ContractResponse, status_code=status.HTTP_201_CREATED)
async def create_contract(
    data: ContractCreate,
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    return await service.create_contract(data, current_user.id)


@router.get("", response_model=ContractListResponse)
async def list_contracts(
    status_filter: Optional[ContractStatus] = None,
    cursor: Optional[str] = Query(None, description="cursor برای pagination"),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    items, next_cursor = await service.list_contracts_cursor(
        current_user.id, cursor=cursor, limit=limit, status_filter=status_filter
    )
    return ContractListResponse(items=items, total=len(items), next_cursor=next_cursor)


@router.get("/{contract_id}", response_model=ContractResponse)
async def get_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    return await service.get_contract(contract_id, current_user.id)


@router.put("/{contract_id}", response_model=ContractResponse)
async def update_contract(
    contract_id: uuid.UUID,
    data: ContractUpdate,
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    return await service.update_contract(contract_id, data, current_user.id)


@router.post("/{contract_id}/sign", response_model=ContractResponse)
async def sign_contract(
    contract_id: uuid.UUID,
    body: ContractSignRequest,
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    return await service.sign_contract(contract_id, current_user.id)


@router.delete("/{contract_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_contract(
    contract_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    service: ContractService = Depends(get_contract_service),
):
    await service.delete_draft(contract_id, current_user.id)
