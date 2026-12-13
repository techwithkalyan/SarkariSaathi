import json
import logging

from fastapi import APIRouter
from fastapi import HTTPException

from src.database.firestore_client import vector_search_status
from src.eligibility.rules import load_schemes_data

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/health")
def health_check():
    """Liveness probe; does not depend on external services or scheme data."""
    return {"status": "healthy"}


@router.get("/ready")
def readiness_check():
    """Readiness probe; local matching is sufficient when Firestore is down."""
    try:
        schemes = load_schemes_data()
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        logger.warning(json.dumps({
            "event": "readiness_failed",
            "check": "bundled_schemes",
            "reason": type(exc).__name__,
        }))
        raise HTTPException(
            status_code=503,
            detail={
                "status": "not_ready",
                "checks": {"bundled_schemes": "unavailable"},
            },
        ) from None

    valid_schemes = (
        isinstance(schemes, list)
        and bool(schemes)
        and all(
            isinstance(scheme, dict)
            and isinstance(scheme.get("scheme_id"), str)
            and bool(scheme["scheme_id"].strip())
            for scheme in schemes
        )
    )
    if not valid_schemes:
        logger.warning(json.dumps({
            "event": "readiness_failed",
            "check": "bundled_schemes",
            "reason": "invalid_dataset",
        }))
        raise HTTPException(
            status_code=503,
            detail={
                "status": "not_ready",
                "checks": {"bundled_schemes": "unavailable"},
            },
        )

    search = vector_search_status()
    return {
        "status": "ready",
        "degraded": search["mode"] == "local_fallback",
        "checks": {
            "bundled_schemes": "ready",
            "vector_search": search,
        },
        "scheme_count": len(schemes),
    }
