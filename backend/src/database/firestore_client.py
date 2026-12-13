"""
Firestore (Native mode) vector-search client.

Drop-in replacement for chroma_client: same public functions / return shapes,
but semantic search runs against Firestore KNN (find_nearest) over the
`schemes_<lang>` collections that were migrated from ChromaDB.

Queries use the pinned all-MiniLM-L6-v2 ONNX model and verify its name and
revision against metadata stored with each indexed vector.
"""
import json
import logging
import os
import time

from src.config import settings
from src.database.embedding_model import (
    EmbeddingMetadataMismatch,
    assert_embedding_metadata,
    create_embedder,
    embedding_metadata,
)

_db = None
_embedder = None

# When credentials or the network are missing, resolving them blocks for
# seconds (metadata-server probe). Remember the failure for a while so a check
# falls back to the bundled dataset immediately instead of every request paying
# that cost. A real Firestore that starts working is picked up after this.
_UNAVAILABLE_FOR_SECONDS = 300.0
_retry_after = 0.0
_unavailable_reason = None
logger = logging.getLogger(__name__)


def _mark_unavailable(reason: str = "unknown") -> None:
    global _retry_after, _unavailable_reason
    _retry_after = time.monotonic() + _UNAVAILABLE_FOR_SECONDS
    _unavailable_reason = reason


def vector_search_status() -> dict:
    """Describe the selected vector-search path without probing external services."""
    if time.monotonic() < _retry_after:
        return {
            "mode": "local_fallback",
            "reason": _unavailable_reason or "backoff",
        }
    return {"mode": "firestore", "reason": None}


def is_available() -> bool:
    """Whether a Firestore attempt is allowed, based on the current backoff."""

    return vector_search_status()["mode"] == "firestore"


def _get_embedder():
    """Lazy singleton pinned MiniLM-L6-v2 embedder."""
    global _embedder
    if _embedder is None:
        _embedder = create_embedder()
    return _embedder


def _get_db():
    """
    Lazy singleton Firestore client. Auth resolution order:
      1. GOOGLE_APPLICATION_CREDENTIALS_JSON env (inline JSON — handy on Render/Cloud Run)
      2. GOOGLE_APPLICATION_CREDENTIALS path (env or settings)
      3. Application Default Credentials (gcloud / metadata server)
    """
    global _db
    if _db is None:
        if time.monotonic() < _retry_after:
            raise RuntimeError("Firestore unavailable; using the bundled dataset")

        from google.cloud import firestore

        project = settings.GCP_PROJECT_ID or None
        database = settings.FIRESTORE_DATABASE

        try:
            inline = os.getenv("GOOGLE_APPLICATION_CREDENTIALS_JSON")
            if inline:
                from google.oauth2 import service_account
                info = json.loads(inline)
                creds = service_account.Credentials.from_service_account_info(info)
                _db = firestore.Client(project=project or info.get("project_id"),
                                       database=database, credentials=creds)
            else:
                if settings.GOOGLE_APPLICATION_CREDENTIALS and not os.getenv("GOOGLE_APPLICATION_CREDENTIALS"):
                    os.environ["GOOGLE_APPLICATION_CREDENTIALS"] = settings.GOOGLE_APPLICATION_CREDENTIALS
                _db = firestore.Client(project=project, database=database)
        except Exception as exc:
            _mark_unavailable(type(exc).__name__)
            raise
    return _db


def embed(text: str):
    """Return a 384-dim python float list for a single string."""
    return [float(x) for x in _get_embedder()([text])[0]]


async def init_firestore():
    """Warm up embedder + client at startup. Non-fatal so the app still boots."""
    try:
        _get_embedder()
        _get_db()
        logger.info(json.dumps({"event": "firestore_initialized"}))
    except Exception as exc:                       # noqa: BLE001
        _mark_unavailable(type(exc).__name__)
        logger.warning(json.dumps({
            "event": "firestore_initialization_failed",
            "reason": type(exc).__name__,
            "fallback": "local",
        }))


def query_schemes(query_text: str, language: str, top_k: int = 10):
    """
    Semantic search via Firestore KNN. Returns ChromaDB-compatible shape:
        {"ids": [[...]], "documents": [[...]], "metadatas": [[...]]}
    """
    try:
        from google.cloud.firestore_v1.vector import Vector
        from google.cloud.firestore_v1.base_vector_query import DistanceMeasure

        db = _get_db()
        qvec = Vector(embed(query_text))
        measure = getattr(DistanceMeasure, settings.VECTOR_DISTANCE.upper(), DistanceMeasure.COSINE)

        snaps = (
            db.collection(f"schemes_{language}")
              .find_nearest("embedding", qvec, distance_measure=measure, limit=top_k)
              .get()
        )
    except Exception as exc:
        _mark_unavailable(type(exc).__name__)
        raise

    ids, docs, metas = [], [], []
    expected = embedding_metadata()
    for s in snaps:
        d = s.to_dict() or {}
        try:
            assert_embedding_metadata(d, f"Firestore vector {s.id}")
        except EmbeddingMetadataMismatch:
            _mark_unavailable("embedding_metadata_mismatch")
            raise
        ids.append(s.id)
        docs.append(d.get("document", ""))
        metas.append({
            "scheme_id": d.get("scheme_id", s.id),
            "name": d.get("name", ""),
            "benefit_amount": d.get("benefit_amount", ""),
            "state_list": json.dumps(d.get("state_list", ["all"])),
            **expected,
        })

    return {"ids": [ids], "documents": [docs], "metadatas": [metas]}


def get_scheme_details(
    scheme_id: str,
    language: str,
    scheme_data: dict | None = None,
) -> dict:
    """Build the client-facing detail record from an already-loaded scheme when possible."""
    if scheme_data is None:
        schemes_path = os.path.join(os.path.dirname(__file__), "schemes.json")
        if not os.path.exists(schemes_path):
            return {}

        with open(schemes_path, "r", encoding="utf-8") as f:
            schemes = json.load(f)
        scheme_data = next(
            (item for item in schemes if item.get("scheme_id") == scheme_id),
            None,
        )

    if not scheme_data or scheme_data.get("scheme_id") != scheme_id:
        return {}

    result = {
        "scheme_id": scheme_id,
        "name_en": scheme_data.get("name", "Unknown Scheme"),
        "name_local": scheme_data.get("name", "Unknown Scheme"),
        "description_en": scheme_data.get("description", ""),
        "state_list": scheme_data.get("state_list", ["all"]),
        "benefit_amount": scheme_data.get("benefit_amount", "Varies"),
        "eligibility_match_score": 0.0,
        "required_documents": scheme_data.get("required_documents", ["Aadhaar", "Bank Account"]),
        "steps_to_apply": scheme_data.get("steps_to_apply", [
            {"step": 1, "action_en": "Register online", "action_local": "Register online", "link": None}
        ]),
        "apply_link": "",
        "state_specific": "",
        "contact": {"Toll-free": "1800-000-0000"},
    }
    for field in (
        "application_mode",
        "application_office",
        "application_fee",
        "processing_time",
        "application_opens_at",
        "benefit_details",
    ):
        if field in scheme_data:
            result[field] = scheme_data[field]

    return result
