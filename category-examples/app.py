"""Local HR category examples. All employee records are fictitious."""

import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

from fastapi import Depends, FastAPI, HTTPException, Response
from fastapi.responses import FileResponse
from prometheus_client import CONTENT_TYPE_LATEST, generate_latest

from database import create_database, encrypted_reason
from observability import instrument
from performance import cached_reader, measure_read
from security import reason_cipher, require_reviewer

WEB = Path(__file__).parent / "web"


def create_app(token=None):
    cipher = reason_cipher()
    engine = create_database(cipher)
    read = cached_reader(engine)

    @asynccontextmanager
    async def lifespan(app):
        yield
        read.cache_clear()
        engine.dispose()

    app = FastAPI(lifespan=lifespan)
    registry = instrument(app)

    @app.get("/")
    async def home():
        return FileResponse(WEB / "index.html")

    @app.get("/dashboard.js")
    async def dashboard():
        return FileResponse(WEB / "dashboard.js", media_type="text/javascript")

    @app.get("/health")
    async def health():
        return {"status": "ok"}

    @app.get("/api/leaves")
    async def leaves(response: Response, status: Literal["Pending", "Approved"] | None = None):
        rows, seconds = measure_read(read, status)
        response.headers["Server-Timing"] = f"lookup;dur={seconds * 1000:.3f}"
        return rows

    @app.get("/api/leaves/{leave_id}/reason", dependencies=[Depends(require_reviewer(token))])
    async def reason(leave_id: int, response: Response):
        value = encrypted_reason(engine, leave_id)
        if value is None:
            raise HTTPException(404, "Unknown leave request")
        response.headers["Cache-Control"] = "no-store"
        return {"reason": cipher.decrypt(value).decode()}

    @app.get("/metrics")
    async def metrics():
        return Response(generate_latest(registry), media_type=CONTENT_TYPE_LATEST)

    return app


app = create_app(os.getenv("DEMO_REVIEW_TOKEN"))
