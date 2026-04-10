"""
Prometheus Metrics
نصب: pip install prometheus-client
"""
import time
import logging
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)

try:
    from prometheus_client import (
        Counter, Histogram, Gauge, Info,
        generate_latest, CONTENT_TYPE_LATEST, REGISTRY,
    )
    PROMETHEUS_ENABLED = True
except ImportError:
    PROMETHEUS_ENABLED = False
    logger.info("prometheus-client not installed, metrics disabled")


if PROMETHEUS_ENABLED:
    http_requests_total = Counter(
        "http_requests_total",
        "Total HTTP requests",
        ["method", "endpoint", "status"],
    )
    http_request_duration = Histogram(
        "http_request_duration_seconds",
        "HTTP request duration in seconds",
        ["method", "endpoint"],
        buckets=[0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0],
    )
    active_ws_connections = Gauge(
        "active_ws_connections",
        "Active WebSocket connections",
    )
    db_pool_checked_out = Gauge(
        "db_pool_checked_out",
        "Database connections currently checked out",
    )
    db_pool_size = Gauge(
        "db_pool_size",
        "Database connection pool size",
    )
    contracts_created_total = Counter(
        "contracts_created_total",
        "Total contracts created",
        ["contract_type"],
    )
    otp_sent_total = Counter(
        "otp_sent_total",
        "Total OTP messages sent",
        ["provider", "status"],
    )
    app_info = Info("amline_app", "Amline application info")
    app_info.info({"version": "1.0.0", "environment": "production"})


class PrometheusMiddleware(BaseHTTPMiddleware):
    """Middleware برای ثبت خودکار metrics هر request"""

    SKIP_PATHS = {"/health", "/health/detailed", "/api/v1/metrics", "/docs", "/openapi.json"}

    async def dispatch(self, request: Request, call_next):
        if not PROMETHEUS_ENABLED or request.url.path in self.SKIP_PATHS:
            return await call_next(request)

        start = time.monotonic()
        response = await call_next(request)
        duration = time.monotonic() - start

        # normalize path (حذف UUIDs برای cardinality کم)
        path = self._normalize_path(request.url.path)

        http_requests_total.labels(
            method=request.method,
            endpoint=path,
            status=response.status_code,
        ).inc()
        http_request_duration.labels(
            method=request.method,
            endpoint=path,
        ).observe(duration)

        return response

    @staticmethod
    def _normalize_path(path: str) -> str:
        import re
        # جایگزینی UUID با {id}
        path = re.sub(
            r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}",
            "{id}", path
        )
        return path


def get_metrics_response() -> Response:
    if not PROMETHEUS_ENABLED:
        return Response(content="# prometheus-client not installed\n", media_type="text/plain")
    return Response(content=generate_latest(REGISTRY), media_type=CONTENT_TYPE_LATEST)


def update_db_pool_metrics(engine):
    """آپدیت metrics مربوط به connection pool"""
    if not PROMETHEUS_ENABLED:
        return
    try:
        pool = engine.pool
        db_pool_size.set(pool.size())
        db_pool_checked_out.set(pool.checkedout())
    except Exception:
        pass
