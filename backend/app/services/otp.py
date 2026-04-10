import httpx
import redis.asyncio as aioredis
from app.core.security import generate_otp
from app.core.config import get_settings

settings = get_settings()

OTP_KEY = "otp:{mobile}"
OTP_ATTEMPTS_KEY = "otp_attempts:{mobile}"
RATE_LIMIT_KEY = "otp_rate:{mobile}"


class OTPService:
    def __init__(self, redis_client: aioredis.Redis, kavenegar_api_key: str):
        self.redis = redis_client
        self.api_key = kavenegar_api_key

    async def check_rate_limit(self, mobile: str) -> bool:
        """Returns True if allowed (not rate limited)."""
        key = RATE_LIMIT_KEY.format(mobile=mobile)
        count = await self.redis.incr(key)
        if count == 1:
            await self.redis.expire(key, 300)  # 5 minutes window
        return count <= settings.otp_max_attempts

    async def send_otp(self, mobile: str) -> dict:
        if not await self.check_rate_limit(mobile):
            return {"success": False, "message": "تعداد درخواست‌ها بیش از حد مجاز است. لطفاً ۵ دقیقه صبر کنید."}

        # Dev shortcut — چند شماره برای تست E2E بدون تداخل سقف نرخ یکسان
        if settings.is_development and mobile in frozenset(
            {"09100000000", "09100000001", "09100000002"}
        ):
            code = "111111"
        else:
            code = generate_otp()

        key = OTP_KEY.format(mobile=mobile)
        await self.redis.setex(key, settings.otp_ttl_seconds, code)

        # Reset attempt counter
        attempts_key = OTP_ATTEMPTS_KEY.format(mobile=mobile)
        await self.redis.delete(attempts_key)

        if not settings.is_development:
            await self._send_via_kavenegar(mobile, code)

        return {"success": True, "message": "کد تأیید ارسال شد", "expires_in": settings.otp_ttl_seconds}

    async def verify_otp(self, mobile: str, code: str) -> bool:
        attempts_key = OTP_ATTEMPTS_KEY.format(mobile=mobile)
        attempts = await self.redis.incr(attempts_key)
        if attempts == 1:
            await self.redis.expire(attempts_key, settings.otp_ttl_seconds)

        if attempts > settings.otp_max_attempts:
            return False

        key = OTP_KEY.format(mobile=mobile)
        stored_code = await self.redis.get(key)

        if stored_code and stored_code == code:
            await self.redis.delete(key)
            await self.redis.delete(attempts_key)
            return True
        return False

    async def _send_via_kavenegar(self, mobile: str, code: str):
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                await client.post(
                    f"https://api.kavenegar.com/v1/{self.api_key}/verify/lookup.json",
                    data={"receptor": mobile, "token": code, "template": "verify"},
                )
        except Exception:
            await self._send_via_fallback(mobile, code)

    async def _send_via_fallback(self, mobile: str, code: str):
        # Fallback: log only (replace with SMS provider)
        print(f"[FALLBACK SMS] Mobile: {mobile}, Code: {code}")
