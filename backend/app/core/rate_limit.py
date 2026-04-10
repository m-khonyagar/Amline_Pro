from redis.asyncio import Redis
from fastapi import HTTPException, status


async def check_rate_limit(
    redis: Redis,
    key: str,
    max_requests: int = 3,
    window_seconds: int = 300,
) -> bool:
    """بررسی محدودیت درخواست. True = مجاز، HTTPException 429 = بلاک"""
    current = await redis.incr(key)
    if current == 1:
        await redis.expire(key, window_seconds)
    if current > max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"درخواست زیاد. حداکثر {max_requests} بار در {window_seconds} ثانیه مجاز است.",
        )
    return True


async def distributed_rate_limit(
    redis: Redis,
    user_id: str,
    action: str,
    max_requests: int = 10,
    window: int = 60,
) -> bool:
    """
    Rate limit بر اساس user_id نه IP.
    مناسب برای جلوگیری از abuse توسط کاربران احراز هویت شده.
    """
    key = f"rate:{user_id}:{action}"
    current = await redis.incr(key)
    if current == 1:
        await redis.expire(key, window)
    if current > max_requests:
        ttl = await redis.ttl(key)
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"محدودیت درخواست. {ttl} ثانیه دیگر تلاش کنید.",
            headers={"Retry-After": str(ttl)},
        )
    return True


async def sliding_window_rate_limit(
    redis: Redis,
    key: str,
    max_requests: int,
    window_seconds: int,
) -> bool:
    """
    Sliding window rate limit - دقیق‌تر از fixed window.
    از Redis sorted set استفاده می‌کند.
    """
    import time
    now = time.time()
    window_start = now - window_seconds

    pipe = redis.pipeline()
    pipe.zremrangebyscore(key, 0, window_start)
    pipe.zadd(key, {str(now): now})
    pipe.zcard(key)
    pipe.expire(key, window_seconds)
    results = await pipe.execute()

    count = results[2]
    if count > max_requests:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"درخواست زیاد. حداکثر {max_requests} بار در {window_seconds} ثانیه.",
        )
    return True
