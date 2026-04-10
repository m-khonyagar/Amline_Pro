"""
JSON Structured Logging برای ELK Stack
"""
import logging
import sys
import json
from datetime import datetime, timezone
from app.core.config import get_settings

settings = get_settings()


class JSONFormatter(logging.Formatter):
    """فرمت JSON برای ارسال به Logstash/ELK"""

    def format(self, record: logging.LogRecord) -> str:
        log_data = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "service": "amline-backend",
            "environment": settings.environment,
        }
        if record.exc_info:
            log_data["exception"] = self.formatException(record.exc_info)
        if hasattr(record, "request_id"):
            log_data["request_id"] = record.request_id
        if hasattr(record, "user_id"):
            log_data["user_id"] = record.user_id
        return json.dumps(log_data, ensure_ascii=False)


def setup_logging():
    """تنظیم logging بر اساس محیط"""
    root_logger = logging.getLogger()
    root_logger.setLevel(logging.INFO if not settings.is_development else logging.DEBUG)

    handler = logging.StreamHandler(sys.stdout)

    if settings.is_development:
        # در dev: خوانا
        handler.setFormatter(logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
        ))
    else:
        # در prod: JSON برای ELK
        handler.setFormatter(JSONFormatter())

    root_logger.handlers.clear()
    root_logger.addHandler(handler)

    # کاهش noise از کتابخانه‌ها
    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

    return root_logger


def get_logger(name: str) -> logging.Logger:
    return logging.getLogger(name)
