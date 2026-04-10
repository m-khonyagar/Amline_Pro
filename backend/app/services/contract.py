import uuid
import json
import random
import string
import base64
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, or_, and_
from fastapi import HTTPException, status
from app.models.contract import Contract, ContractStatus
from app.schemas.contract import ContractCreate, ContractUpdate


def _encode_cursor(contract_id: uuid.UUID, created_at: datetime) -> str:
    raw = f"{created_at.isoformat()}|{contract_id}"
    return base64.urlsafe_b64encode(raw.encode()).decode()


def _decode_cursor(cursor: str) -> tuple[datetime, uuid.UUID]:
    raw = base64.urlsafe_b64decode(cursor.encode()).decode()
    ts, cid = raw.split("|", 1)
    return datetime.fromisoformat(ts), uuid.UUID(cid)


class ContractService:
    def __init__(self, db: AsyncSession, redis=None):
        self.db = db
        self.redis = redis

    # ─── Cache helpers ────────────────────────────────────────────────────────

    async def _cache_get(self, key: str):
        if not self.redis:
            return None
        raw = await self.redis.get(key)
        return json.loads(raw) if raw else None

    async def _cache_set(self, key: str, value: dict, ttl: int = 300):
        if self.redis:
            await self.redis.setex(key, ttl, json.dumps(value, default=str))

    async def _cache_del(self, key: str):
        if self.redis:
            await self.redis.delete(key)

    # ─── CRUD ─────────────────────────────────────────────────────────────────

    async def create_contract(self, data: ContractCreate, owner_id: uuid.UUID) -> Contract:
        contract = Contract(
            contract_number=Contract.generate_contract_number(),
            owner_id=owner_id,
            **data.model_dump(),
        )
        self.db.add(contract)
        await self.db.flush()
        await self.db.refresh(contract)
        return contract

    async def get_contract(self, contract_id: uuid.UUID, user_id: uuid.UUID) -> Contract:
        # L1: Redis cache
        cache_key = f"contract:{contract_id}"
        cached = await self._cache_get(cache_key)
        if cached:
            # بررسی دسترسی از cache
            if str(user_id) not in (cached.get("owner_id"), cached.get("tenant_id")):
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="دسترسی مجاز نیست")
            # برگشت از DB برای object واقعی (cache فقط برای validation)

        # L2: Database
        result = await self.db.execute(select(Contract).where(Contract.id == contract_id))
        contract = result.scalar_one_or_none()
        if not contract:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="قرارداد یافت نشد")
        if contract.owner_id != user_id and contract.tenant_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="دسترسی مجاز نیست")

        # ذخیره در cache
        await self._cache_set(cache_key, {
            "owner_id": str(contract.owner_id),
            "tenant_id": str(contract.tenant_id),
            "status": contract.status.value,
        })
        return contract

    async def update_contract(self, contract_id: uuid.UUID, data: ContractUpdate, user_id: uuid.UUID) -> Contract:
        contract = await self.get_contract(contract_id, user_id)
        if not contract.can_be_edited:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="فقط پیش‌نویس قابل ویرایش است")
        if contract.owner_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="فقط مالک می‌تواند ویرایش کند")
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(contract, field, value)
        await self.db.flush()
        await self.db.refresh(contract)
        await self._cache_del(f"contract:{contract_id}")
        return contract

    async def sign_contract(self, contract_id: uuid.UUID, user_id: uuid.UUID) -> Contract:
        contract = await self.get_contract(contract_id, user_id)
        if not contract.can_be_signed:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="این قرارداد قابل امضا نیست")
        now = datetime.now(timezone.utc)
        if contract.status == ContractStatus.DRAFT:
            contract.status = ContractStatus.PENDING_SIGNATURES
        elif contract.status == ContractStatus.PENDING_SIGNATURES:
            contract.status = ContractStatus.SIGNED
            contract.signed_at = now
        await self.db.flush()
        await self.db.refresh(contract)
        await self._cache_del(f"contract:{contract_id}")
        return contract

    async def delete_draft(self, contract_id: uuid.UUID, user_id: uuid.UUID) -> bool:
        contract = await self.get_contract(contract_id, user_id)
        if contract.status != ContractStatus.DRAFT:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="فقط پیش‌نویس قابل حذف است")
        if contract.owner_id != user_id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="فقط مالک می‌تواند حذف کند")
        await self.db.delete(contract)
        await self.db.flush()
        await self._cache_del(f"contract:{contract_id}")
        return True

    async def list_user_contracts(self, user_id: uuid.UUID, status_filter: Optional[ContractStatus] = None) -> List[Contract]:
        query = select(Contract).where(or_(Contract.owner_id == user_id, Contract.tenant_id == user_id))
        if status_filter:
            query = query.where(Contract.status == status_filter)
        query = query.order_by(Contract.created_at.desc())
        result = await self.db.execute(query)
        return list(result.scalars().all())

    async def list_contracts_cursor(
        self,
        user_id: uuid.UUID,
        cursor: Optional[str] = None,
        limit: int = 20,
        status_filter: Optional[ContractStatus] = None,
    ) -> tuple[List[Contract], Optional[str]]:
        """Cursor-based pagination - بازدهی بهتر برای لیست‌های طولانی"""
        query = select(Contract).where(
            or_(Contract.owner_id == user_id, Contract.tenant_id == user_id)
        )
        if status_filter:
            query = query.where(Contract.status == status_filter)

        if cursor:
            cursor_ts, cursor_id = _decode_cursor(cursor)
            query = query.where(
                or_(
                    Contract.created_at < cursor_ts,
                    and_(Contract.created_at == cursor_ts, Contract.id < cursor_id),
                )
            )

        query = query.order_by(Contract.created_at.desc(), Contract.id.desc()).limit(limit + 1)
        result = await self.db.execute(query)
        items = list(result.scalars().all())

        next_cursor = None
        if len(items) > limit:
            items = items[:limit]
            last = items[-1]
            next_cursor = _encode_cursor(last.id, last.created_at)

        return items, next_cursor

    async def generate_tracking_code(self, contract_id: uuid.UUID) -> str:
        result = await self.db.execute(select(Contract).where(Contract.id == contract_id))
        contract = result.scalar_one_or_none()
        if not contract:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="قرارداد یافت نشد")
        code = "TRK-" + "".join(random.choices(string.ascii_uppercase + string.digits, k=10))
        contract.tracking_code = code
        await self.db.flush()
        await self._cache_del(f"contract:{contract_id}")
        return code
