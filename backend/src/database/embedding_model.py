"""Pinned identity for vectors written and queried by this application."""

EMBEDDING_MODEL = "all-MiniLM-L6-v2"
EMBEDDING_REVISION = "sha256:913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3"


class EmbeddingMetadataMismatch(RuntimeError):
    """Stored vectors do not identify the embedding model that produced them."""


def embedding_metadata() -> dict[str, str]:
    return {
        "embedding_model": EMBEDDING_MODEL,
        "embedding_revision": EMBEDDING_REVISION,
    }


def assert_embedding_metadata(metadata: dict | None, resource: str) -> None:
    expected = embedding_metadata()
    if not isinstance(metadata, dict) or any(
        metadata.get(key) != value for key, value in expected.items()
    ):
        raise EmbeddingMetadataMismatch(
            f"{resource} does not match {EMBEDDING_MODEL} revision "
            f"{expected['embedding_revision']}"
        )


def create_embedder():
    from chromadb.utils.embedding_functions.onnx_mini_lm_l6_v2 import ONNXMiniLM_L6_V2

    if (
        ONNXMiniLM_L6_V2.MODEL_NAME != EMBEDDING_MODEL
        or f"sha256:{ONNXMiniLM_L6_V2._MODEL_SHA256}" != EMBEDDING_REVISION
    ):
        raise RuntimeError("Installed Chroma ONNX model does not match the pinned vector identity")
    return ONNXMiniLM_L6_V2()
