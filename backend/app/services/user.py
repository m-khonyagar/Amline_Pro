from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.models.user import User
from app.schemas.user import UserCreate, UserUpdate


class UserService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_by_mobile(self, mobile: str) -> User | None:
        result = await self.db.execute(select(User).where(User.mobile == mobile))
        return result.scalar_one_or_none()

    async def get_by_id(self, user_id) -> User | None:
        result = await self.db.execute(select(User).where(User.id == user_id))
        return result.scalar_one_or_none()

    async def create(self, mobile: str) -> User:
        user = User(mobile=mobile)
        self.db.add(user)
        await self.db.flush()
        await self.db.refresh(user)
        return user

    async def get_or_create(self, mobile: str) -> tuple[User, bool]:
        user = await self.get_by_mobile(mobile)
        if user:
            return user, False
        user = await self.create(mobile)
        return user, True

    async def update(self, user: User, data: UserUpdate) -> User:
        for field, value in data.model_dump(exclude_unset=True).items():
            setattr(user, field, value)
        await self.db.flush()
        await self.db.refresh(user)
        return user
