from contextlib import asynccontextmanager
import time
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.exceptions import RequestValidationError
from app.api.v1.router import router
from app.core.redis_client import get_redis, close_redis
from app.core.config import get_settings
from app.core.database import engine
from app.core.metrics import PrometheusMiddleware
from app.core.logging_config import setup_logging

settings = get_settings()
setup_logging()

# ─── Health helpers ───────────────────────────────────────────────────────────

async def check_postgres() -> dict:
    t0 = time.monotonic()
    try:
        async with engine.connect() as conn:
            await conn.execute(__import__("sqlalchemy").text("SELECT 1"))
        latency = round((time.monotonic() - t0) * 1000, 2)
        pool = engine.pool
        return {
            "status": "ok",
            "latency_ms": latency,
            "pool_size": pool.size(),
            "checked_out": pool.checkedout(),
            "overflow": pool.overflow(),
        }
    except Exception as e:
        return {"status": "error", "detail": str(e)}


async def check_redis() -> dict:
    t0 = time.monotonic()
    try:
        redis = await get_redis()
        await redis.ping()
        latency = round((time.monotonic() - t0) * 1000, 2)
        info = await redis.info("memory")
        used_mb = round(info.get("used_memory", 0) / 1024 / 1024, 2)
        return {"status": "ok", "latency_ms": latency, "used_memory_mb": used_mb}
    except Exception as e:
        return {"status": "error", "detail": str(e)}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await get_redis()
    yield
    # Shutdown
    await close_redis()


app = FastAPI(
    title="Amline Platform API",
    version="1.0.0",
    description="پلتفرم مدیریت قراردادهای اجاره املاک",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(PrometheusMiddleware)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={"detail": exc.errors(), "message": "داده‌های ورودی نامعتبر است"},
    )


@app.exception_handler(Exception)
async def general_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"message": "خطای داخلی سرور"},
    )


app.include_router(router)


@app.get("/health", tags=["Health"])
async def health_check():
    pg = await check_postgres()
    rd = await check_redis()
    overall = "ok" if pg["status"] == "ok" and rd["status"] == "ok" else "degraded"
    return {
        "status": overall,
        "version": "1.0.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "services": {"postgres": pg, "redis": rd},
    }


@app.get("/health/detailed", tags=["Health"])
async def detailed_health():
    pg = await check_postgres()
    rd = await check_redis()
    overall = "ok" if pg["status"] == "ok" and rd["status"] == "ok" else "degraded"

    pool = engine.pool
    pool_usage_pct = 0
    if pool.size() > 0:
        pool_usage_pct = round(pool.checkedout() / (pool.size() + pool.overflow()) * 100, 1)

    return {
        "status": overall,
        "version": "1.0.0",
        "environment": settings.environment,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "dependencies": {
            "postgres": pg,
            "redis": rd,
        },
        "metrics": {
            "db_pool_size": pool.size(),
            "db_pool_checked_out": pool.checkedout(),
            "db_pool_overflow": pool.overflow(),
            "db_pool_usage_pct": pool_usage_pct,
        },
    }


@app.get("/", include_in_schema=False)
async def root():
    return RedirectResponse(url="/docs")
