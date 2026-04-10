from celery import Celery
from app.core.config import get_settings

settings = get_settings()

celery = Celery(
    "amline",
    broker=settings.redis_url.replace("redis://", "redis://") + "/0",
    backend=settings.redis_url + "/1",
    include=["app.tasks"],
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Tehran",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    result_expires=3600,
)
