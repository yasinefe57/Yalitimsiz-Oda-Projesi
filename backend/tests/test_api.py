"""REST API unit tests for health, room state, sessions, interruptions, and sensors."""

from fastapi.testclient import TestClient


def test_health_endpoint_is_public(client: TestClient) -> None:
    """Health endpoint returns 200 without requiring X-API-Key."""
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["environment"] == "test"
    assert body["active_ws_connections"] == 0


def test_room_state_get_and_update(client: TestClient, auth_headers: dict[str, str]) -> None:
    """Room state defaults to AVAILABLE/GREEN and updates cleanly to FOCUS/RED."""
    initial = client.get("/api/v1/room/state", headers=auth_headers)
    assert initial.status_code == 200
    assert initial.json()["status"] == "AVAILABLE"
    assert initial.json()["led_color"] == "GREEN"

    updated = client.put(
        "/api/v1/room/state",
        headers=auth_headers,
        json={"status": "FOCUS"},
    )
    assert updated.status_code == 200
    assert updated.json()["status"] == "FOCUS"
    assert updated.json()["led_color"] == "RED"

    invalid_extra = client.put(
        "/api/v1/room/state",
        headers=auth_headers,
        json={"status": "AVAILABLE", "unexpected_field": True},
    )
    assert invalid_extra.status_code == 422

    missing_session = client.put(
        "/api/v1/room/state",
        headers=auth_headers,
        json={"status": "FOCUS", "active_session_id": 9999},
    )
    assert missing_session.status_code == 404


def test_focus_session_crud_lifecycle(client: TestClient, auth_headers: dict[str, str]) -> None:
    """Creating, listing, updating, stopping, and deleting sessions syncs room state."""
    create_resp = client.post(
        "/api/v1/sessions",
        headers=auth_headers,
        json={"target_duration_minutes": 45, "mode": "deep_work", "notes": "Math study"},
    )
    assert create_resp.status_code == 201
    session_data = create_resp.json()
    session_id = session_data["id"]
    assert session_data["is_active"] is True
    assert session_data["target_duration_minutes"] == 45

    room_resp = client.get("/api/v1/room/state", headers=auth_headers)
    assert room_resp.json()["status"] == "FOCUS"
    assert room_resp.json()["led_color"] == "RED"
    assert room_resp.json()["active_session_id"] == session_id

    list_resp = client.get("/api/v1/sessions?active_only=true", headers=auth_headers)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    patch_resp = client.patch(
        f"/api/v1/sessions/{session_id}",
        headers=auth_headers,
        json={"notes": "Updated notes"},
    )
    assert patch_resp.status_code == 200
    assert patch_resp.json()["notes"] == "Updated notes"

    stop_resp = client.post(f"/api/v1/sessions/{session_id}/stop", headers=auth_headers)
    assert stop_resp.status_code == 200
    stopped = stop_resp.json()
    assert stopped["is_active"] is False
    assert stopped["ended_at"] is not None
    assert stopped["focus_score"] == 100.0

    room_after = client.get("/api/v1/room/state", headers=auth_headers)
    assert room_after.json()["status"] == "AVAILABLE"
    assert room_after.json()["led_color"] == "GREEN"
    assert room_after.json()["active_session_id"] is None

    delete_resp = client.delete(f"/api/v1/sessions/{session_id}", headers=auth_headers)
    assert delete_resp.status_code == 204

    not_found = client.get(f"/api/v1/sessions/{session_id}", headers=auth_headers)
    assert not_found.status_code == 404


def test_interruptions_link_to_active_session(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    """Creating an interruption auto-links to active session and increments its count."""
    session_resp = client.post(
        "/api/v1/sessions",
        headers=auth_headers,
        json={"target_duration_minutes": 25, "mode": "pomodoro"},
    )
    session_id = session_resp.json()["id"]

    knock_resp = client.post(
        "/api/v1/interruptions",
        headers=auth_headers,
        json={"type": "knock", "severity": 82.5, "details": "Door knock detected"},
    )
    assert knock_resp.status_code == 201
    knock_data = knock_resp.json()
    assert knock_data["session_id"] == session_id
    assert knock_data["type"] == "knock"

    session_check = client.get(f"/api/v1/sessions/{session_id}", headers=auth_headers)
    assert session_check.json()["interruption_count"] == 1

    filtered = client.get(
        f"/api/v1/interruptions?session_id={session_id}&type=knock",
        headers=auth_headers,
    )
    assert filtered.status_code == 200
    assert len(filtered.json()) == 1

    missing_session = client.post(
        "/api/v1/interruptions",
        headers=auth_headers,
        json={"type": "noise", "severity": 50.0, "session_id": 99999},
    )
    assert missing_session.status_code == 404


def test_sensors_latest_endpoint(client: TestClient, auth_headers: dict[str, str]) -> None:
    """Latest sensor endpoint returns null when empty and newest sample after inserts."""
    empty_resp = client.get("/api/v1/sensors/latest", headers=auth_headers)
    assert empty_resp.status_code == 200
    assert empty_resp.json() is None

    first = client.post(
        "/api/v1/sensors",
        headers=auth_headers,
        json={
            "noise_level": 34.5,
            "knock_detected": False,
            "ldr_value": 420,
            "led_status": "AVAILABLE",
        },
    )
    assert first.status_code == 201

    second = client.post(
        "/api/v1/sensors",
        headers=auth_headers,
        json={
            "noise_level": 71.2,
            "knock_detected": True,
            "ldr_value": 815,
            "led_status": "FOCUS",
        },
    )
    assert second.status_code == 201

    latest = client.get("/api/v1/sensors/latest", headers=auth_headers)
    assert latest.status_code == 200
    data = latest.json()
    assert data["ldr_value"] == 815
    assert data["knock_detected"] is True
    assert data["led_status"] == "FOCUS"
