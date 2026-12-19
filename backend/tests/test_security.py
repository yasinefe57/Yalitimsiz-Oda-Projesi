"""Security tests covering API key auth (401), strict CORS, and rate limiting (429)."""

from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.core.config import Settings
from tests.conftest import ALLOWED_ORIGIN


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/v1/room/state"),
        ("PUT", "/api/v1/room/state"),
        ("GET", "/api/v1/sessions"),
        ("POST", "/api/v1/sessions"),
        ("GET", "/api/v1/interruptions"),
        ("POST", "/api/v1/interruptions"),
        ("GET", "/api/v1/sensors/latest"),
    ],
)
def test_protected_endpoints_reject_missing_or_invalid_api_key(
    client: TestClient,
    method: str,
    path: str,
) -> None:
    """Protected routes must return 401 when X-API-Key is absent or invalid."""
    missing_resp = client.request(method, path)
    assert missing_resp.status_code == 401

    wrong_resp = client.request(method, path, headers={"X-API-Key": "wrong-key"})
    assert wrong_resp.status_code == 401


def test_strict_cors_allows_configured_origin_and_blocks_unknown(client: TestClient) -> None:
    """CORS headers are granted only to explicitly whitelisted origins."""
    allowed_resp = client.options(
        "/api/v1/health",
        headers={
            "Origin": ALLOWED_ORIGIN,
            "Access-Control-Request-Method": "GET",
        },
    )
    assert allowed_resp.status_code == 200
    assert allowed_resp.headers.get("access-control-allow-origin") == ALLOWED_ORIGIN

    blocked_resp = client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://malicious.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert blocked_resp.headers.get("access-control-allow-origin") is None


def test_settings_rejects_wildcard_cors_origin() -> None:
    """Wildcard '*' in CORS_ORIGINS must fail validation."""
    with pytest.raises(ValidationError):
        Settings(cors_origins="*")


def test_rate_limiting_returns_429(
    client_factory: Callable[..., TestClient],
    auth_headers: dict[str, str],
) -> None:
    """Exceeding per-minute rate limit returns HTTP 429."""
    limited_client = client_factory(rate_limit_per_minute=3)

    for _ in range(3):
        resp = limited_client.get("/api/v1/room/state", headers=auth_headers)
        assert resp.status_code == 200

    blocked = limited_client.get("/api/v1/room/state", headers=auth_headers)
    assert blocked.status_code == 429
    assert "Rate limit exceeded" in blocked.json()["detail"]
