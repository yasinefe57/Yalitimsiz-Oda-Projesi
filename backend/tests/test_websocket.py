"""WebSocket authentication, ping/pong, and live broadcast tests."""

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from tests.conftest import TEST_WS_TOKEN


def test_websocket_rejects_missing_and_invalid_token(client: TestClient) -> None:
    """WebSocket connection closes with 1008 when token is missing or invalid."""
    with pytest.raises(WebSocketDisconnect) as exc_missing:
        with client.websocket_connect("/ws/live"):
            pass
    assert exc_missing.value.code == 1008

    with pytest.raises(WebSocketDisconnect) as exc_invalid:
        with client.websocket_connect("/ws/live?token=invalid-token"):
            pass
    assert exc_invalid.value.code == 1008


def test_websocket_connect_ping_and_header_auth(client: TestClient) -> None:
    """Valid query or header token connects, receives welcome event, and handles ping/pong."""
    with client.websocket_connect(f"/ws/live?token={TEST_WS_TOKEN}") as ws:
        welcome = ws.receive_json()
        assert welcome["type"] == "connected"

        ws.send_text("ping")
        pong = ws.receive_json()
        assert pong["type"] == "pong"

    with client.websocket_connect("/ws/live", headers={"X-WS-Token": TEST_WS_TOKEN}) as ws_hdr:
        welcome_hdr = ws_hdr.receive_json()
        assert welcome_hdr["type"] == "connected"


def test_websocket_receives_live_broadcasts(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    """REST state mutations broadcast real-time events to connected WebSocket clients."""
    with client.websocket_connect(f"/ws/live?token={TEST_WS_TOKEN}") as ws:
        welcome = ws.receive_json()
        assert welcome["type"] == "connected"

        resp = client.put(
            "/api/v1/room/state",
            headers=auth_headers,
            json={"status": "FOCUS"},
        )
        assert resp.status_code == 200

        event = ws.receive_json()
        assert event["type"] == "room_state_updated"
        assert event["data"]["status"] == "FOCUS"
        assert event["data"]["led_color"] == "RED"

        int_resp = client.post(
            "/api/v1/interruptions",
            headers=auth_headers,
            json={"type": "light", "severity": 65.0},
        )
        assert int_resp.status_code == 201

        int_event = ws.receive_json()
        assert int_event["type"] == "interruption_detected"
        assert int_event["data"]["type"] == "light"
