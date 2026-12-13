import json
import logging
import os
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from src.routes import chat, health, webhook
from src.database.firestore_client import init_firestore, vector_search_status

app = FastAPI(title="SarkariSaathi Backend")
request_logger = logging.getLogger("uvicorn.error")


def _cors_origins(configured: str | None = None) -> list[str]:
    if configured is None:
        configured = os.getenv("CORS_ORIGINS")
    if configured is None:
        return [
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
        ]

    origins = [origin.strip() for origin in configured.split(",") if origin.strip()]
    if "*" in origins:
        raise ValueError("CORS_ORIGINS must list explicit origins; wildcard origins are not allowed")
    return origins

# Allow frontend to call you
app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins(),
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)


@app.middleware("http")
async def request_logging_middleware(request: Request, call_next):
    request_id = uuid.uuid4().hex
    started_at = time.perf_counter()

    try:
        response = await call_next(request)
    except Exception as exc:
        route = request.scope.get("route")
        request_logger.error(json.dumps({
            "event": "http_request",
            "request_id": request_id,
            "method": request.method,
            "path": getattr(route, "path", "unmatched"),
            "status_code": 500,
            "duration_ms": round((time.perf_counter() - started_at) * 1000, 2),
            "vector_search": vector_search_status(),
            "error": type(exc).__name__,
        }))
        raise

    route = request.scope.get("route")
    response.headers["X-Request-ID"] = request_id
    log_entry = json.dumps({
        "event": "http_request",
        "request_id": request_id,
        "method": request.method,
        "path": getattr(route, "path", "unmatched"),
        "status_code": response.status_code,
        "duration_ms": round((time.perf_counter() - started_at) * 1000, 2),
        "vector_search": vector_search_status(),
    })
    request_logger.log(
        logging.WARNING if response.status_code >= 400 else logging.INFO,
        log_entry,
    )
    return response


@app.on_event("startup")
async def startup():
    """Warm the database client and the matcher, and never a model.

    Firestore resolution and the first match are what a citizen's first check
    would otherwise pay for. A model call here would be worse than slow: a cold
    Gemini timeout at boot leaves Gemini cooling down, so the first citizens
    would be answered by Groq.
    """
    await init_firestore()

    from src.eligibility.matcher import match_schemes_for_profile

    try:
        match_schemes_for_profile(
            profile={
                "age": "18-25",
                "monthly_income": "10000",
                "state": "Bihar",
                "occupation": "farmer",
                "gender": "Female",
                "family_size": 4,
                "has_land": False,
                "land_size_acres": 0,
            },
            language="en",
        )
    except Exception as exc:                      # noqa: BLE001 - warm-up is best effort
        logging.getLogger(__name__).warning(json.dumps({
            "event": "startup_warmup_failed",
            "reason": type(exc).__name__,
        }))

# Mount routes at root AND under /api (Firebase Hosting rewrites /api/** -> Cloud Run)
for _r in (health.router, chat.router, webhook.router):
    app.include_router(_r)
    app.include_router(_r, prefix="/api")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
