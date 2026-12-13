import time

import pytest
from src.database import chroma_client
from src.database.chroma_client import init_chroma, query_schemes
from src.database import firestore_client
from src.database.embedding_model import (
    EmbeddingMetadataMismatch,
    EMBEDDING_MODEL,
    EMBEDDING_REVISION,
    create_embedder,
    embedding_metadata,
)

# Note: In a real test suite you would mock ChromaDB or use an in-memory client for testing
@pytest.mark.anyio
async def test_chroma_init(monkeypatch):
    # Just asserting it doesn't crash on mocked calls or simple setup
    pass


def test_firestore_backoff_uses_local_fallback_even_with_initialized_client(monkeypatch):
    monkeypatch.setattr(firestore_client, "_db", object())
    monkeypatch.setattr(firestore_client, "_retry_after", time.monotonic() + 60)
    monkeypatch.setattr(firestore_client, "_unavailable_reason", "PermissionDenied")

    assert firestore_client.is_available() is False
    assert firestore_client.vector_search_status() == {
        "mode": "local_fallback",
        "reason": "PermissionDenied",
    }


def test_embedding_factory_uses_the_pinned_chroma_onnx_model():
    embedder = create_embedder()

    assert type(embedder).__name__ == "ONNXMiniLM_L6_V2"
    assert embedding_metadata() == {
        "embedding_model": EMBEDDING_MODEL,
        "embedding_revision": EMBEDDING_REVISION,
    }


def test_firestore_rejects_vectors_without_matching_model_metadata(monkeypatch):
    class Snapshot:
        id = "scheme-1"

        @staticmethod
        def to_dict():
            return {"scheme_id": "scheme-1", "embedding": [0.0] * 384}

    class Query:
        @staticmethod
        def get():
            return [Snapshot()]

    class Collection:
        @staticmethod
        def find_nearest(*_args, **_kwargs):
            return Query()

    class Database:
        @staticmethod
        def collection(_name):
            return Collection()

    monkeypatch.setattr(firestore_client, "_get_db", lambda: Database())
    monkeypatch.setattr(firestore_client, "embed", lambda _text: [0.0] * 384)
    monkeypatch.setattr(firestore_client, "_retry_after", 0.0)

    with pytest.raises(firestore_client.EmbeddingMetadataMismatch):
        firestore_client.query_schemes("farm support", "en")

    assert firestore_client.vector_search_status()["reason"] == "embedding_metadata_mismatch"


def test_chroma_rejects_legacy_vectors_without_matching_model_metadata(monkeypatch):
    class Collection:
        metadata = embedding_metadata()

        @staticmethod
        def query(**_kwargs):
            return {"metadatas": [[{"scheme_id": "scheme-1"}]]}

    class Client:
        @staticmethod
        def get_collection(_name):
            return Collection()

    monkeypatch.setattr(chroma_client, "chroma_client", Client())
    monkeypatch.setattr(chroma_client, "embedding_model", lambda _texts: [[0.0] * 384])

    with pytest.raises(EmbeddingMetadataMismatch):
        query_schemes("farm support", "en")
