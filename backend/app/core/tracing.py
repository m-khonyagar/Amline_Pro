"""
OpenTelemetry + Jaeger Tracing
نصب: pip install opentelemetry-sdk opentelemetry-exporter-jaeger
      opentelemetry-instrumentation-fastapi opentelemetry-instrumentation-sqlalchemy
      opentelemetry-instrumentation-redis opentelemetry-instrumentation-httpx
"""
import logging
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


def setup_tracing(app=None, engine=None):
    """تنظیم Jaeger tracing - در صورت نصب نبودن کتابخانه‌ها، gracefully skip می‌کند"""
    if not settings.is_development and not getattr(settings, "jaeger_enabled", False):
        return None

    try:
        from opentelemetry import trace
        from opentelemetry.sdk.resources import SERVICE_NAME, Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor

        resource = Resource(attributes={SERVICE_NAME: "amline-backend"})
        provider = TracerProvider(resource=resource)

        # Jaeger exporter
        try:
            from opentelemetry.exporter.jaeger.thrift import JaegerExporter
            jaeger_exporter = JaegerExporter(
                agent_host_name=getattr(settings, "jaeger_host", "localhost"),
                agent_port=int(getattr(settings, "jaeger_port", 6831)),
            )
            provider.add_span_processor(BatchSpanProcessor(jaeger_exporter))
            logger.info("Jaeger tracing enabled")
        except ImportError:
            logger.warning("Jaeger exporter not installed, using console exporter")
            from opentelemetry.sdk.trace.export import ConsoleSpanExporter
            provider.add_span_processor(BatchSpanProcessor(ConsoleSpanExporter()))

        trace.set_tracer_provider(provider)

        # Auto-instrumentation
        if app:
            try:
                from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
                FastAPIInstrumentor.instrument_app(app)
            except ImportError:
                pass

        if engine:
            try:
                from opentelemetry.instrumentation.sqlalchemy import SQLAlchemyInstrumentor
                SQLAlchemyInstrumentor().instrument(engine=engine.sync_engine)
            except ImportError:
                pass

        try:
            from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
            HTTPXClientInstrumentor().instrument()
        except ImportError:
            pass

        return trace.get_tracer("amline")

    except ImportError:
        logger.info("OpenTelemetry not installed, tracing disabled")
        return None
