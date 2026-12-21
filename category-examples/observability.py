"""Request logs, Prometheus metrics and OpenTelemetry trace spans."""

import logging
from collections import deque
from time import perf_counter

from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor, SpanExporter, SpanExportResult
from prometheus_client import CollectorRegistry, Counter, Histogram

log = logging.getLogger("uvicorn.error")


class RecentSpans(SpanExporter):
    def __init__(self):
        self.spans = deque(maxlen=50)

    def export(self, spans):
        self.spans.extend(spans)
        return SpanExportResult.SUCCESS


def instrument(app):
    registry = CollectorRegistry()
    requests = Counter("leave_requests", "HTTP requests", ["status"], registry=registry)
    latency = Histogram("leave_request_seconds", "HTTP duration", registry=registry)
    provider = TracerProvider()
    tracer = provider.get_tracer("leave-demo")
    exporter = RecentSpans()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    app.state.spans = exporter.spans

    @app.middleware("http")
    async def observe(request, call_next):
        started = perf_counter()
        status = 500
        with tracer.start_as_current_span("http.request") as span:
            try:
                response = await call_next(request)
                status = response.status_code
                response.headers["X-Trace-Id"] = format(span.get_span_context().trace_id, "032x")
                return response
            finally:
                elapsed = perf_counter() - started
                route = getattr(request.scope.get("route"), "path", "unknown")
                span.set_attribute("http.route", route)
                span.set_attribute("http.response.status_code", status)
                requests.labels(str(status)).inc()
                latency.observe(elapsed)
                log.info("route=%s status=%s duration_ms=%.2f trace_id=%032x",
                         route, status, elapsed * 1000, span.get_span_context().trace_id)

    return registry
