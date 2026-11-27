import pytest


@pytest.fixture
def anyio_backend():
    """Anyio ships its own pytest plugin; pytest-asyncio is not installed."""
    return "asyncio"
