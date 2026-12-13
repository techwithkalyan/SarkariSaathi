import requests
import json
import os
import tempfile
from src.config import settings
from src.data_pipeline.transformer import transform_scheme

def fetch_schemes_from_myscheme():
    """Fetch, validate, and atomically replace the bundled scheme dataset."""
    try:
        response = requests.get(settings.MYSCHEME_API_URL, params={"state": "all"}, timeout=10)
        response.raise_for_status()
        schemes = response.json()
    except requests.RequestException as exc:
        raise RuntimeError(
            f"Failed to fetch schemes from {settings.MYSCHEME_API_URL}"
        ) from exc

    if not isinstance(schemes, list) or not schemes:
        raise ValueError("MyScheme response must contain a non-empty list of schemes")
    
    transformed = []
    seen_ids = set()
    for index, scheme in enumerate(schemes):
        if not isinstance(scheme, dict):
            raise ValueError(f"MyScheme record at index {index} is not an object")

        normalized = transform_scheme(scheme)
        raw_id = normalized.get("scheme_id")
        raw_name = normalized.get("name")
        if not isinstance(raw_id, str) or not raw_id.strip():
            raise ValueError(f"MyScheme record at index {index} is missing a string id")
        if not isinstance(raw_name, str) or not raw_name.strip():
            raise ValueError(f"MyScheme record at index {index} is missing a name")
        scheme_id = raw_id.strip()
        if scheme_id in seen_ids:
            raise ValueError(f"MyScheme response contains duplicate id: {scheme_id}")

        seen_ids.add(scheme_id)
        normalized["scheme_id"] = scheme_id
        normalized["name"] = raw_name.strip()
        transformed.append(normalized)
    
    database_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'database'))
    os.makedirs(database_dir, exist_ok=True)
    schemes_path = os.path.join(database_dir, 'schemes.json')
    temporary_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode='w',
            encoding='utf-8',
            dir=database_dir,
            prefix='.schemes-',
            suffix='.tmp',
            delete=False,
        ) as f:
            temporary_path = f.name
            json.dump(transformed, f, indent=2)

        os.replace(temporary_path, schemes_path)
        temporary_path = None
    finally:
        if temporary_path and os.path.exists(temporary_path):
            os.remove(temporary_path)
    
    return len(transformed)

if __name__ == "__main__":
    count = fetch_schemes_from_myscheme()
    print(f"Indexed {count} schemes")
