# Firestore vector DB — backend setup

Semantic search now runs against **Firestore (Native mode) KNN** instead of a local
ChromaDB store. Data lives in project `sarkarisaathi-687f1`, collections
`schemes_<lang>` (en, hi, te, ta, kn, mr, ml, gu, or, pa, bn, ur, mni, as), each doc
carrying a 384-dim `embedding` Vector field with a vector index, plus
`embedding_model` and `embedding_revision` fields copied from the embedding
metadata below.

## How it connects
```
profile answers   ->  all bundled scheme rules (no vector cutoff)
free-text question -> matcher.query_schemes() -> Firestore KNN
```
- `backend/src/database/firestore_client.py` — the client (drop-in for the old chroma_client).
- Both indexing and query embedding use the pinned Chroma ONNX
  `all-MiniLM-L6-v2` model (384 dimensions), archive SHA-256
  `913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3`.
- Store `embedding_model=all-MiniLM-L6-v2` and
  `embedding_revision=sha256:913d7300ceae3b2dbc2c50d1de4baacab4be7b9380491c27fab7418616a16ec3`
  on every Firestore vector document. Queries reject missing or mismatched
  metadata and fall back to local term search. Verify/rebuild older vectors
  before migrating them; do not label an unverified vector with this identity.
- Full scheme details (documents, steps) still come from `database/schemes.json`.
- Frontend needs **no** Firebase code; the DB is server-side only.

## Run locally
```bash
cd backend
pip install -r requirements.txt
export GOOGLE_APPLICATION_CREDENTIALS=/abs/path/to/firebase-sa.json
export GCP_PROJECT_ID=sarkarisaathi-687f1
uvicorn src.main:app --reload --no-access-log --port 8000
```

## Run with docker-compose (from repo root)
```bash
# point SA_KEY_PATH at your service-account JSON, then:
SA_KEY_PATH=/abs/path/to/firebase-sa.json GROQ_API_KEY=xxx docker-compose up
```
The key is mounted read-only at `/app/secrets/firebase-sa.json` inside the container.

## Deploy on Render
`render.yaml` already declares the env vars. In the Render dashboard set (sync:false):
- `GOOGLE_APPLICATION_CREDENTIALS_JSON` = the **entire** service-account JSON (one line)
- `GROQ_API_KEY`

The client auto-detects inline JSON, so no file is needed on Render.

## Config knobs (env / src/config.py)
| var | default | meaning |
|---|---|---|
| `GCP_PROJECT_ID` | sarkarisaathi-687f1 | Firebase/GCP project |
| `FIRESTORE_DATABASE` | (default) | Firestore database id |
| `GOOGLE_APPLICATION_CREDENTIALS` | "" | path to SA JSON (or use ADC) |
| `GOOGLE_APPLICATION_CREDENTIALS_JSON` | "" | inline SA JSON (Render/Cloud Run) |
| `VECTOR_DISTANCE` | COSINE | COSINE \| EUCLIDEAN \| DOT_PRODUCT |

## ⚠️ Security
Never commit the service-account JSON. `.gitignore` already blocks `secrets/`,
`*firebase-adminsdk*.json`, `*-sa.json`, etc. Rotate keys in the Firebase console
(Project settings → Service accounts) if one leaks.
