import uuid
from typing import List
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from fastapi import HTTPException, status
from app.models.wallet import Wallet, WalletTransaction, TransactionType


class WalletService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_or_create_wallet(self, user_id: uuid.UUID) -> Wallet:
        result = await self.db.execute(select(Wallet).where(Wallet.user_id == user_id))
        wallet = result.scalar_one_or_none()
        if not wallet:
            wallet = Wallet(user_id=user_id)
            self.db.add(wallet)
            await self.db.flush()
            await self.db.refresh(wallet)
        return wallet

    async def get_balance(self, user_id: uuid.UUID) -> int:
        wallet = await self.get_or_create_wallet(user_id)
        return wallet.balance

    async def get_transactions(self, user_id: uuid.UUID, limit: int = 50, offset: int = 0) -> List[WalletTransaction]:
        wallet = await self.get_or_create_wallet(user_id)
        result = await self.db.execute(
            select(WalletTransaction)
            .where(WalletTransaction.wallet_id == wallet.id)
            .order_by(WalletTransaction.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    async def deposit(self, user_id: uuid.UUID, amount: int, reference: str, description: str = "شارژ کیف پول") -> WalletTransaction:
        if amount <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="مبلغ باید مثبت باشد")
        wallet = await self.get_or_create_wallet(user_id)
        wallet.balance += amount
        tx = WalletTransaction(
            wallet_id=wallet.id,
            amount=amount,
            type=TransactionType.CREDIT,
            reference_id=reference,
            description=description,
        )
        self.db.add(tx)
        await self.db.flush()
        await self.db.refresh(tx)
        return tx

    async def withdraw(self, user_id: uuid.UUID, amount: int, reference: str, description: str = "برداشت از کیف پول") -> WalletTransaction:
        if amount <= 0:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="مبلغ باید مثبت باشد")
        wallet = await self.get_or_create_wallet(user_id)
        if wallet.balance < amount:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="موجودی کافی نیست")
        wallet.balance -= amount
        tx = WalletTransaction(
            wallet_id=wallet.id,
            amount=amount,
            type=TransactionType.DEBIT,
            reference_id=reference,
            description=description,
        )
        self.db.add(tx)
        await self.db.flush()
        await self.db.refresh(tx)
        return tx
