"""Shared pytest fixtures for OdakGuard backend tests."""

from collections.abc import Callable, Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import Settings
from app.db.database import create_db_engine, get_db, init_db
from app.main import create_app

TEST_API_KEY = "test-api-key-odakguard-1234"
TEST_WS_TOKEN = "test-ws-token-odakguard-5678"
ALLOWED_ORIGIN = "http://localhost:5173"


def build_test_settings(**overrides: object) -> Settings:
    """Create isolated test settings with sensible defaults."""
    base: dict[str, object] = {
        "app_env": "test",
        "database_url": "sqlite:///:memory:",
        "api_key": TEST_API_KEY,
        "ws_token": TEST_WS_TOKEN,
        "cors_origins": f"{ALLOWED_ORIGIN},http://127.0.0.1:5173",
        "rate_limit_per_minute": 1000,
        "ws_heartbeat_interval_sec": 5.0,
    }
    base.update(overrides)
    return Settings(**base)  # type: ignore[arg-type]


@pytest.fixture
def client_factory() -> Generator[Callable[..., TestClient], None, None]:
    """Factory fixture that creates an isolated TestClient with its own in-memory DB."""
    clients: list[TestClient] = []

    def _create(**settings_overrides: object) -> TestClient:
        settings = build_test_settings(**settings_overrides)
        test_engine = create_db_engine(settings.database_url)
        init_db(bind_engine=test_engine)
        testing_session_local = sessionmaker(
            bind=test_engine,
            autocommit=False,
            autoflush=False,
            expire_on_commit=False,
        )

        def override_get_db() -> Generator[Session, None, None]:
            db = testing_session_local()
            try:
                yield db
            finally:
                db.close()

        app = create_app(
            settings_override=settings,
            session_factory=testing_session_local,
        )
        app.dependency_overrides[get_db] = override_get_db

        test_client = TestClient(app)
        clients.append(test_client)
        return test_client

    yield _create

    for active_client in clients:
        active_client.close()


@pytest.fixture
def client(client_factory: Callable[..., TestClient]) -> TestClient:
    """Default isolated TestClient for API and WebSocket tests."""
    return client_factory()


@pytest.fixture
def auth_headers() -> dict[str, str]:
    """Valid API key headers for protected endpoints."""
    return {"X-API-Key": TEST_API_KEY}
