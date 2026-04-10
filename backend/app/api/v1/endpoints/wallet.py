import uuid
from typing import List
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.services.wallet import WalletService

router = APIRouter()


class TransactionOut(BaseModel):
    id: uuid.UUID
    amount: int
    type: str
    reference_id: str | None
    description: str | None
    created_at: str

    model_config = {"from_attributes": True}


@router.get("/balance")
async def get_balance(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WalletService(db)
    balance = await service.get_balance(current_user.id)
    return {"balance": balance, "currency": "IRR"}


@router.get("/transactions")
async def get_transactions(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WalletService(db)
    transactions = await service.get_transactions(current_user.id, limit, offset)
    return {
        "transactions": [
            {
                "id": str(tx.id),
                "amount": tx.amount,
                "type": tx.type.value,
                "reference_id": tx.reference_id,
                "description": tx.description,
                "created_at": tx.created_at.isoformat(),
            }
            for tx in transactions
        ],
        "total": len(transactions),
    }


@router.post("/deposit")
async def deposit(
    amount: int = Query(..., gt=0, description="مبلغ به ریال"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WalletService(db)
    tx = await service.deposit(current_user.id, amount, reference="mock_deposit")
    balance = await service.get_balance(current_user.id)
    return {
        "message": "شارژ موفق",
        "transaction_id": str(tx.id),
        "amount": amount,
        "new_balance": balance,
    }


@router.post("/withdraw")
async def withdraw(
    amount: int = Query(..., gt=0, description="مبلغ به ریال"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = WalletService(db)
    tx = await service.withdraw(current_user.id, amount, reference="mock_withdraw")
    balance = await service.get_balance(current_user.id)
    return {
        "message": "برداشت موفق",
        "transaction_id": str(tx.id),
        "amount": amount,
        "new_balance": balance,
    }
