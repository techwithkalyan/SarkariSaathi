import json

import pytest

from src.data_pipeline import myscheme_scraper


class FakeResponse:
    def __init__(self, payload):
        self.payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self.payload


def use_isolated_dataset(tmp_path, monkeypatch):
    pipeline_dir = tmp_path / "src" / "data_pipeline"
    database_dir = tmp_path / "src" / "database"
    pipeline_dir.mkdir(parents=True)
    database_dir.mkdir(parents=True)

    target = database_dir / "schemes.json"
    target.write_text('[{"scheme_id":"existing"}]', encoding="utf-8")
    monkeypatch.setattr(myscheme_scraper, "__file__", str(pipeline_dir / "myscheme_scraper.py"))
    return target


@pytest.mark.parametrize(
    "payload",
    [
        [],
        {},
        [None],
        [{"name": "Missing id"}],
        [{"id": "scheme-1", "name": "Valid"}, {"id": "scheme-1", "name": "Duplicate"}],
        [{"id": "scheme-1", "name": ""}],
    ],
)
def test_invalid_feed_does_not_replace_existing_dataset(tmp_path, monkeypatch, payload):
    target = use_isolated_dataset(tmp_path, monkeypatch)
    monkeypatch.setattr(
        myscheme_scraper.requests,
        "get",
        lambda *_args, **_kwargs: FakeResponse(payload),
    )

    with pytest.raises(ValueError):
        myscheme_scraper.fetch_schemes_from_myscheme()

    assert target.read_text(encoding="utf-8") == '[{"scheme_id":"existing"}]'


def test_valid_feed_replaces_dataset_with_transformed_records(tmp_path, monkeypatch):
    target = use_isolated_dataset(tmp_path, monkeypatch)
    monkeypatch.setattr(
        myscheme_scraper.requests,
        "get",
        lambda *_args, **_kwargs: FakeResponse([
            {
                "id": "scheme-2",
                "name": "Valid scheme",
                "description": "Description",
                "funding": "1000",
                "eligibility": {"age_min": 18},
                "applicable_states": ["all"],
            },
        ]),
    )

    assert myscheme_scraper.fetch_schemes_from_myscheme() == 1
    assert json.loads(target.read_text(encoding="utf-8")) == [
        {
            "scheme_id": "scheme-2",
            "name": "Valid scheme",
            "description": "Description",
            "benefit_amount": "1000",
            "eligibility_rules": {"age_min": 18},
            "state_list": ["all"],
        },
    ]


def test_fetch_failure_is_visible_and_preserves_existing_dataset(tmp_path, monkeypatch):
    target = use_isolated_dataset(tmp_path, monkeypatch)

    def fail_fetch(*_args, **_kwargs):
        raise myscheme_scraper.requests.RequestException("network unavailable")

    monkeypatch.setattr(myscheme_scraper.requests, "get", fail_fetch)

    with pytest.raises(RuntimeError, match="Failed to fetch schemes"):
        myscheme_scraper.fetch_schemes_from_myscheme()

    assert target.read_text(encoding="utf-8") == '[{"scheme_id":"existing"}]'


def test_write_failure_keeps_original_dataset_and_cleans_temporary_file(tmp_path, monkeypatch):
    target = use_isolated_dataset(tmp_path, monkeypatch)
    monkeypatch.setattr(
        myscheme_scraper.requests,
        "get",
        lambda *_args, **_kwargs: FakeResponse([{"id": "scheme-2", "name": "Valid"}]),
    )

    def fail_replace(*_args):
        raise OSError("replace failed")

    monkeypatch.setattr(myscheme_scraper.os, "replace", fail_replace)

    with pytest.raises(OSError, match="replace failed"):
        myscheme_scraper.fetch_schemes_from_myscheme()

    assert target.read_text(encoding="utf-8") == '[{"scheme_id":"existing"}]'
    assert list(target.parent.iterdir()) == [target]
