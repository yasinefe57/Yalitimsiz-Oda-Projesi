"""Phase 8 end-to-end integration, security hardening, and latency tests."""

import time
from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import TEST_WS_TOKEN


def _receive_until_type(
    ws: Any,
    expected_type: str,
    max_frames: int = 10,
) -> dict[str, Any]:
    """Read WebSocket frames until a message with ``expected_type`` arrives."""
    seen: list[str] = []
    for _ in range(max_frames):
        payload: dict[str, Any] = ws.receive_json()
        msg_type = str(payload.get("type", ""))
        seen.append(msg_type)
        if msg_type == expected_type:
            return payload
    raise AssertionError(f"Expected WS event '{expected_type}', only received: {seen}")


def test_e2e_multi_client_web_and_mobile_ws_sync(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    """Backend (simulator) <-> Web <-> Mobile simultaneous WebSocket sync test.

    Verifies that two concurrent WebSocket clients (representing Web and Mobile)
    stay synchronized across session start, simulated door knock, mode toggle,
    and session stop.
    """
    with (
        client.websocket_connect(f"/ws/live?token={TEST_WS_TOKEN}") as web_ws,
        client.websocket_connect("/ws/live", headers={"X-WS-Token": TEST_WS_TOKEN}) as mobile_ws,
    ):
        assert web_ws.receive_json()["type"] == "connected"
        assert mobile_ws.receive_json()["type"] == "connected"

        # 1. Start a focus session (e.g. from Web)
        start_resp = client.post(
            "/api/v1/sessions",
            headers=auth_headers,
            json={"target_duration_minutes": 45, "mode": "FOCUS", "notes": "E2E derin odak"},
        )
        assert start_resp.status_code == 201
        session_id = start_resp.json()["id"]

        web_started = _receive_until_type(web_ws, "session_started")
        mobile_started = _receive_until_type(mobile_ws, "session_started")
        assert web_started["data"]["id"] == session_id
        assert mobile_started["data"]["id"] == session_id

        web_room = _receive_until_type(web_ws, "room_state_updated")
        mobile_room = _receive_until_type(mobile_ws, "room_state_updated")
        assert web_room["data"]["status"] == "FOCUS"
        assert mobile_room["data"]["led_color"] == "RED"

        # 2. Trigger simulated door knock (Backend simulator -> Web + Mobile)
        knock_resp = client.post(
            "/api/v1/simulator/knock",
            headers=auth_headers,
            json={"intensity": 82.0},
        )
        assert knock_resp.status_code == 200

        web_knock = _receive_until_type(web_ws, "interruption_detected")
        mobile_knock = _receive_until_type(mobile_ws, "interruption_detected")
        assert web_knock["data"]["type"] == "knock"
        assert mobile_knock["data"]["type"] == "knock"
        assert web_knock["data"]["session_id"] == session_id
        assert mobile_knock["data"]["session_id"] == session_id

        # 3. Switch room mode (e.g. from Mobile -> Web + Mobile synced)
        mode_resp = client.put(
            "/api/v1/room/state",
            headers=auth_headers,
            json={"status": "AVAILABLE"},
        )
        assert mode_resp.status_code == 200

        web_mode = _receive_until_type(web_ws, "room_state_updated")
        mobile_mode = _receive_until_type(mobile_ws, "room_state_updated")
        assert web_mode["data"]["status"] == "AVAILABLE"
        assert mobile_mode["data"]["led_color"] == "GREEN"

        # 4. Stop focus session -> both clients receive session_stopped
        stop_resp = client.post(
            f"/api/v1/sessions/{session_id}/stop",
            headers=auth_headers,
            json={"notes": "E2E tamamlandi"},
        )
        assert stop_resp.status_code == 200
        stopped = stop_resp.json()
        assert stopped["is_active"] is False
        assert stopped["interruption_count"] >= 1

        web_stopped = _receive_until_type(web_ws, "session_stopped")
        mobile_stopped = _receive_until_type(mobile_ws, "session_stopped")
        assert web_stopped["data"]["id"] == session_id
        assert mobile_stopped["data"]["id"] == session_id


@pytest.mark.parametrize(
    ("method", "path"),
    [
        ("GET", "/api/v1/analytics/summary"),
        ("GET", "/api/v1/analytics/heatmap"),
        ("GET", "/api/v1/analytics/trends"),
        ("GET", "/api/v1/analytics/recommendations"),
        ("GET", "/api/v1/analytics/export/csv"),
        ("GET", "/api/v1/simulator/status"),
        ("POST", "/api/v1/simulator/knock"),
        ("POST", "/api/v1/simulator/noise"),
        ("POST", "/api/v1/simulator/light"),
    ],
)
def test_analytics_and_simulator_routes_enforce_api_key(
    client: TestClient,
    method: str,
    path: str,
) -> None:
    """Analytics and simulator endpoints must reject unauthenticated requests with 401."""
    assert client.request(method, path).status_code == 401
    assert client.request(method, path, headers={"X-API-Key": "invalid"}).status_code == 401


def test_sql_injection_and_pydantic_input_sanitization(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    """SQL injection payloads are safely parameterized and invalid inputs are rejected."""
    sqli_payload = "'; DROP TABLE focus_sessions; --"

    # Stored safely via SQLAlchemy ORM parameterized insert
    create_resp = client.post(
        "/api/v1/sessions",
        headers=auth_headers,
        json={"target_duration_minutes": 25, "mode": "FOCUS", "notes": sqli_payload},
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    assert created["notes"] == sqli_payload

    # Table remains intact and queryable
    list_resp = client.get("/api/v1/sessions", headers=auth_headers)
    assert list_resp.status_code == 200
    assert any(item["id"] == created["id"] for item in list_resp.json())

    # Query parameter SQLi / invalid types rejected with 422
    bad_days = client.get(
        "/api/v1/analytics/summary?days=1;DROP TABLE focus_sessions",
        headers=auth_headers,
    )
    assert bad_days.status_code == 422

    bad_period = client.get(
        "/api/v1/analytics/trends?period=daily' OR '1'='1",
        headers=auth_headers,
    )
    assert bad_period.status_code == 422

    # Pydantic rejects out-of-range or invalid enum fields
    bad_mode = client.put(
        "/api/v1/room/state",
        headers=auth_headers,
        json={"status": "INVALID_MODE"},
    )
    assert bad_mode.status_code == 422

    bad_severity = client.post(
        "/api/v1/interruptions",
        headers=auth_headers,
        json={"type": "knock", "severity": 999.0},
    )
    assert bad_severity.status_code == 422


def test_api_and_websocket_latency_budget(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    """Verify local REST and WebSocket event round-trip latencies stay fast (<200ms)."""
    endpoints = [
        "/api/v1/health",
        "/api/v1/room/state",
        "/api/v1/analytics/summary",
    ]
    for path in endpoints:
        start = time.perf_counter()
        resp = client.get(path, headers=auth_headers)
        elapsed_ms = (time.perf_counter() - start) * 1000
        assert resp.status_code == 200
        assert elapsed_ms < 200.0, f"{path} took {elapsed_ms:.1f}ms"

    with client.websocket_connect(f"/ws/live?token={TEST_WS_TOKEN}") as ws:
        assert ws.receive_json()["type"] == "connected"
        ws_start = time.perf_counter()
        ws.send_text("ping")
        pong = ws.receive_json()
        ws_elapsed_ms = (time.perf_counter() - ws_start) * 1000
        assert pong["type"] == "pong"
        assert ws_elapsed_ms < 150.0, f"WS ping/pong took {ws_elapsed_ms:.1f}ms"
