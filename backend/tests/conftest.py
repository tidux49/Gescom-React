"""Fixtures partagées pour tous les tests."""
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from mongomock_motor import AsyncMongoMockClient

from app.main import app


@pytest_asyncio.fixture
async def mock_db():
    """Base de données MongoDB en mémoire, réinitialisée à chaque test."""
    client = AsyncMongoMockClient()
    db = client["test_gescom"]
    yield db
    client.close()


@pytest_asyncio.fixture
async def client(mock_db):
    """Client HTTP async avec la DB mockée injectée dans l'app."""
    app.state.db = mock_db
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac
