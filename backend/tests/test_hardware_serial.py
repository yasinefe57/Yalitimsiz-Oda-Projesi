"""Unit tests for SerialHardwareBridge (mocked COM port + invalid port resilience)."""

import asyncio
import json
import time
from collections import deque
from collections.abc import Callable
from typing import Any

import pytest
import serial
from fastapi.testclient import TestClient

from app.hardware.protocol import ArduinoSensorPacket
from app.hardware.serial_bridge import SerialHardwareBridge
from app.models.enums import RoomMode


class _FakeSerialPort:
    """In-memory mock replacement for pyserial.Serial."""

    def __init__(self, lines: list[bytes]) -> None:
        self._lines: deque[bytes] = deque(lines)
        self.written: list[bytes] = []
        self.closed = False

    def readline(self) -> bytes:
        if self._lines:
            return self._lines.popleft()
        time.sleep(0.01)
        return b""

    def write(self, data: bytes) -> int:
        self.written.append(data)
        return len(data)

    def flush(self) -> None:
        return None

    def close(self) -> None:
        self.closed = True


@pytest.mark.asyncio
async def test_serial_bridge_reads_valid_lines_skips_corrupt_and_sends_mode() -> None:
    """Serial bridge parses valid JSON lines, counts malformed lines, and writes SET_MODE."""
    fake_port = _FakeSerialPort(
        [
            b"corrupted-frame\n",
            b"\n",
            b'{"knock": false, "ldr": 410, "noise": 34.2, "led": "AVAILABLE", "ts": 100}\n',
            b'{"knock": true, "ldr": 420, "noise": 79.0, "led": "FOCUS", "ts": 250}\n',
        ]
    )
    received: list[ArduinoSensorPacket] = []

    async def on_packet(packet: ArduinoSensorPacket) -> None:
        received.append(packet)

    def factory(**_kwargs: Any) -> _FakeSerialPort:
        return fake_port

    bridge = SerialHardwareBridge(
        port="COM_MOCK",
        baudrate=9600,
        reconnect_initial_sec=0.05,
        serial_factory=factory,
    )
    bridge.set_packet_handler(on_packet)

    await bridge.start()
    try:
        for _ in range(40):
            if len(received) >= 2:
                break
            await asyncio.sleep(0.02)

        assert bridge.is_connected is True
        assert len(received) == 2
        assert received[0].ldr == 410
        assert received[1].knock is True
        assert bridge.parse_errors == 1

        sent = await bridge.send_mode(RoomMode.FOCUS)
        assert sent is True
        assert len(fake_port.written) == 1
        assert json.loads(fake_port.written[0].decode("utf-8")) == {
            "cmd": "SET_MODE",
            "mode": "FOCUS",
        }
    finally:
        await bridge.stop()

    assert fake_port.closed is True
    assert bridge.is_connected is False


@pytest.mark.asyncio
async def test_serial_bridge_handles_invalid_port_without_crashing() -> None:
    """Serial bridge retries safely and never crashes when the COM port cannot be opened."""

    def failing_factory(**_kwargs: Any) -> Any:
        raise serial.SerialException("Port COM999 not found")

    bridge = SerialHardwareBridge(
        port="COM999",
        baudrate=9600,
        reconnect_initial_sec=0.03,
        reconnect_max_sec=0.06,
        serial_factory=failing_factory,
    )

    await bridge.start()
    try:
        await asyncio.sleep(0.1)
        assert bridge.is_running is True
        assert bridge.is_connected is False
        assert bridge.reconnect_attempts >= 2
        assert bridge.last_error is not None
        assert "COM999" in bridge.last_error

        # Sending mode while disconnected should fail safely without raising
        assert await bridge.send_mode(RoomMode.FOCUS) is False
        assert bridge.current_led_mode == RoomMode.FOCUS
    finally:
        await bridge.stop()

    assert bridge.is_running is False


def test_app_lifespan_survives_invalid_serial_port(
    client_factory: Callable[..., TestClient],
    auth_headers: dict[str, str],
) -> None:
    """FastAPI app in serial mode starts and serves requests even if COM port is invalid."""
    client = client_factory(hardware_mode="serial", serial_port="INVALID_COM_PORT_999")
    with client:
        time.sleep(0.05)
        health = client.get("/api/v1/health")
        assert health.status_code == 200
        assert health.json()["hardware_mode"] == "serial"

        room_resp = client.put(
            "/api/v1/room/state",
            headers=auth_headers,
            json={"status": "FOCUS"},
        )
        assert room_resp.status_code == 200
        assert room_resp.json()["status"] == "FOCUS"
