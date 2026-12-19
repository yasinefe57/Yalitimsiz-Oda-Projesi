"""Unit and integration tests for IoT simulator, endpoints, DB persistence, and WS broadcast."""

import asyncio
import time
from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from app.hardware.protocol import ArduinoSensorPacket
from app.hardware.simulator import IoTSimulatorBridge
from app.models.enums import RoomMode
from tests.conftest import TEST_WS_TOKEN


@pytest.mark.asyncio
async def test_simulator_background_stream_and_manual_triggers() -> None:
    """Simulator emits ambient ticks, handles manual triggers, and syncs LED mode."""
    received: list[ArduinoSensorPacket] = []

    async def on_packet(packet: ArduinoSensorPacket) -> None:
        received.append(packet)

    sim = IoTSimulatorBridge(interval_sec=0.03, initial_ldr=450, base_noise_db=35.0, seed=42)
    sim.set_packet_handler(on_packet)

    await sim.start()
    try:
        assert sim.is_running is True
        assert sim.is_connected is True
        await asyncio.sleep(0.1)
        assert len(received) >= 2

        assert await sim.send_mode(RoomMode.FOCUS) is True
        knock_pkt = await sim.trigger_knock(intensity=88.0)
        assert knock_pkt.knock is True
        assert knock_pkt.led == RoomMode.FOCUS
        assert knock_pkt.noise >= 88.0

        light_pkt = await sim.set_light_level(920)
        assert light_pkt.ldr == 920
        assert light_pkt.led == RoomMode.FOCUS

        noise_pkt = await sim.trigger_noise_spike(95.5)
        assert noise_pkt.noise == 95.5
        assert noise_pkt.knock is False
    finally:
        await sim.stop()

    assert sim.is_running is False


def test_simulator_endpoints_persist_and_broadcast(
    client: TestClient,
    auth_headers: dict[str, str],
) -> None:
    """Simulator endpoints persist readings/interruptions, update sessions, and broadcast WS."""
    # Start a focus session -> LED mode should sync to FOCUS
    session_resp = client.post(
        "/api/v1/sessions",
        headers=auth_headers,
        json={"target_duration_minutes": 25, "mode": "pomodoro"},
    )
    assert session_resp.status_code == 201
    session_id = session_resp.json()["id"]

    status_resp = client.get("/api/v1/simulator/status", headers=auth_headers)
    assert status_resp.status_code == 200
    assert status_resp.json()["mode"] == "simulator"
    assert status_resp.json()["led_mode"] == "FOCUS"

    with client.websocket_connect(f"/ws/live?token={TEST_WS_TOKEN}") as ws:
        welcome = ws.receive_json()
        assert welcome["type"] == "connected"

        # 1. Trigger door knock
        knock_resp = client.post(
            "/api/v1/simulator/knock",
            headers=auth_headers,
            json={"intensity": 86.0},
        )
        assert knock_resp.status_code == 200
        assert knock_resp.json()["action"] == "knock"
        assert knock_resp.json()["packet"]["knock"] is True
        assert knock_resp.json()["packet"]["led"] == "FOCUS"

        ws_sensor_1 = ws.receive_json()
        assert ws_sensor_1["type"] == "sensor_reading"
        assert ws_sensor_1["data"]["knock_detected"] is True

        ws_int_1 = ws.receive_json()
        assert ws_int_1["type"] == "interruption_detected"
        assert ws_int_1["data"]["type"] == "knock"
        assert ws_int_1["data"]["session_id"] == session_id

        # 2. Trigger sudden light change (450 -> 900)
        light_resp = client.post(
            "/api/v1/simulator/light",
            headers=auth_headers,
            json={"ldr_value": 900},
        )
        assert light_resp.status_code == 200
        assert light_resp.json()["packet"]["ldr"] == 900

        ws_sensor_2 = ws.receive_json()
        assert ws_sensor_2["type"] == "sensor_reading"
        assert ws_sensor_2["data"]["ldr_value"] == 900

        ws_int_2 = ws.receive_json()
        assert ws_int_2["type"] == "interruption_detected"
        assert ws_int_2["data"]["type"] == "light"

        # 3. Trigger ambient noise spike
        noise_resp = client.post(
            "/api/v1/simulator/noise",
            headers=auth_headers,
            json={"noise_level": 89.5},
        )
        assert noise_resp.status_code == 200
        assert noise_resp.json()["packet"]["noise"] == 89.5

        ws_sensor_3 = ws.receive_json()
        assert ws_sensor_3["type"] == "sensor_reading"
        assert ws_sensor_3["data"]["noise_level"] == 89.5

        ws_int_3 = ws.receive_json()
        assert ws_int_3["type"] == "interruption_detected"
        assert ws_int_3["data"]["type"] == "noise"

    # Verify DB persistence: latest reading + 3 interruptions + session counter incremented
    latest_resp = client.get("/api/v1/sensors/latest", headers=auth_headers)
    assert latest_resp.status_code == 200
    assert latest_resp.json()["noise_level"] == 89.5
    assert latest_resp.json()["ldr_value"] == 900

    int_list = client.get(f"/api/v1/interruptions?session_id={session_id}", headers=auth_headers)
    assert int_list.status_code == 200
    assert len(int_list.json()) == 3

    session_after = client.get(f"/api/v1/sessions/{session_id}", headers=auth_headers)
    assert session_after.json()["interruption_count"] == 3

    # Switching room state back to AVAILABLE syncs simulator LED mode
    room_resp = client.put(
        "/api/v1/room/state",
        headers=auth_headers,
        json={"status": "AVAILABLE"},
    )
    assert room_resp.status_code == 200
    status_after = client.get("/api/v1/simulator/status", headers=auth_headers)
    assert status_after.json()["led_mode"] == "AVAILABLE"


def test_simulator_lifespan_streams_continuously(
    client_factory: Callable[..., TestClient],
    auth_headers: dict[str, str],
) -> None:
    """FastAPI lifespan starts the simulator loop and persists continuous sensor samples."""
    client = client_factory(hardware_mode="simulator", simulator_interval_sec=0.05)
    with client:
        time.sleep(0.18)
        status_resp = client.get("/api/v1/simulator/status", headers=auth_headers)
        assert status_resp.status_code == 200
        assert status_resp.json()["is_running"] is True
        assert status_resp.json()["packets_emitted"] >= 2

        latest_resp = client.get("/api/v1/sensors/latest", headers=auth_headers)
        assert latest_resp.status_code == 200
        assert latest_resp.json() is not None


def test_simulator_endpoints_disabled_in_serial_mode(
    client_factory: Callable[..., TestClient],
    auth_headers: dict[str, str],
) -> None:
    """Simulator control endpoints are not mounted when HARDWARE_MODE=serial."""
    serial_client = client_factory(hardware_mode="serial", serial_port="INVALID_COM_999")
    assert serial_client.get("/api/v1/simulator/status", headers=auth_headers).status_code == 404
    assert serial_client.post("/api/v1/simulator/knock", headers=auth_headers).status_code == 404
    assert (
        serial_client.post(
            "/api/v1/simulator/light",
            headers=auth_headers,
            json={"ldr_value": 500},
        ).status_code
        == 404
    )
    assert serial_client.post("/api/v1/simulator/noise", headers=auth_headers).status_code == 404
