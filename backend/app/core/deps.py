import redis.asyncio as aioredis
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.security import verify_token
from app.core.redis_client import get_redis
from app.core.config import get_settings
from app.models.user import User, UserRole
from app.services.user import UserService
from app.services.otp import OTPService

settings = get_settings()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/verify-otp", auto_error=True)


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
    redis: aioredis.Redis = Depends(get_redis),
) -> User:
    payload = verify_token(token, token_type="access")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="توکن نامعتبر است")

    # Check if token is revoked
    revoked = await redis.get(f"revoked_token:{token}")
    if revoked:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="توکن باطل شده است")

    user_service = UserService(db)
    user = await user_service.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاربر یافت نشد")
    return user


async def get_current_active_user(current_user: User = Depends(get_current_user)) -> User:
    if not current_user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="حساب کاربری غیرفعال است")
    return current_user


async def get_current_admin(current_user: User = Depends(get_current_active_user)) -> User:
    if current_user.role != UserRole.admin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="دسترسی فقط برای ادمین")
    return current_user


async def get_current_agent(current_user: User = Depends(get_current_active_user)) -> User:
    if current_user.role not in (UserRole.agent, UserRole.admin):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="دسترسی فقط برای مشاور")
    return current_user


async def get_otp_service(redis: aioredis.Redis = Depends(get_redis)) -> OTPService:
    return OTPService(redis_client=redis, kavenegar_api_key=settings.kavenegar_api_key)


async def get_user_service(db: AsyncSession = Depends(get_db)) -> UserService:
    return UserService(db)
