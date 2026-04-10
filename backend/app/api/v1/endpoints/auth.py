from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
import redis.asyncio as aioredis
from app.core.database import get_db
from app.core.security import create_access_token, create_refresh_token, verify_token
from app.core.deps import get_current_active_user, get_otp_service, get_user_service, get_redis
from app.core.rate_limit import check_rate_limit
from app.schemas.token import OTPSendRequest, OTPSendResponse, OTPVerifyRequest, TokenResponse
from app.schemas.user import UserResponse
from app.services.otp import OTPService
from app.services.user import UserService
from app.models.user import User
from app.core.config import get_settings

router = APIRouter()
settings = get_settings()


@router.post("/send-otp", response_model=OTPSendResponse)
async def send_otp(
    body: OTPSendRequest,
    otp_service: OTPService = Depends(get_otp_service),
    redis: aioredis.Redis = Depends(get_redis),
):
    await check_rate_limit(redis, f"send_otp_ip:{body.mobile}", max_requests=3, window_seconds=300)
    result = await otp_service.send_otp(body.mobile)
    if not result["success"]:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=result["message"])
    return OTPSendResponse(message=result["message"], expires_in=result["expires_in"])


@router.post("/verify-otp", response_model=TokenResponse)
async def verify_otp(
    body: OTPVerifyRequest,
    otp_service: OTPService = Depends(get_otp_service),
    user_service: UserService = Depends(get_user_service),
    redis: aioredis.Redis = Depends(get_redis),
):
    is_valid = await otp_service.verify_otp(body.mobile, body.code)
    if not is_valid:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="کد تأیید نامعتبر یا منقضی شده است")

    user, _ = await user_service.get_or_create(body.mobile)

    token_data = {"sub": str(user.id), "mobile": user.mobile, "role": user.role.value}
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    # Store refresh token in Redis
    await redis.setex(
        f"refresh_token:{user.id}",
        settings.refresh_token_expire_days * 86400,
        refresh_token,
    )

    return TokenResponse(access_token=access_token, refresh_token=refresh_token)


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    refresh_token: str,
    user_service: UserService = Depends(get_user_service),
    redis: aioredis.Redis = Depends(get_redis),
):
    payload = verify_token(refresh_token, token_type="refresh")
    user_id = payload.get("sub")
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="توکن نامعتبر است")

    stored = await redis.get(f"refresh_token:{user_id}")
    if not stored or stored != refresh_token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="توکن باطل شده است")

    user = await user_service.get_by_id(user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="کاربر یافت نشد")

    token_data = {"sub": str(user.id), "mobile": user.mobile, "role": user.role.value}
    new_access = create_access_token(token_data)
    new_refresh = create_refresh_token(token_data)

    await redis.setex(
        f"refresh_token:{user.id}",
        settings.refresh_token_expire_days * 86400,
        new_refresh,
    )

    return TokenResponse(access_token=new_access, refresh_token=new_refresh)


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_active_user)):
    return current_user
