"""Unit tests for Arduino <-> Backend JSON protocol parsing and factory selection."""

import json

import pytest

from app.hardware import (
    IoTSimulatorBridge,
    SerialHardwareBridge,
    create_hardware_bridge,
    parse_sensor_packet,
    serialize_mode_command,
)
from app.models.enums import RoomMode
from tests.conftest import build_test_settings


def test_parse_valid_sensor_packet() -> None:
    """Valid Arduino NDJSON lines parse cleanly into typed ArduinoSensorPacket models."""
    raw = '{"knock": true, "ldr": 512, "noise": 68.5, "led": "FOCUS", "ts": 10240}\n'
    packet = parse_sensor_packet(raw)

    assert packet is not None
    assert packet.knock is True
    assert packet.ldr == 512
    assert packet.noise == 68.5
    assert packet.led == RoomMode.FOCUS
    assert packet.ts == 10240


@pytest.mark.parametrize(
    "raw_line",
    [
        "",
        "   \n",
        "not-json",
        "[1, 2, 3]",
        '{"knock": false}',
        '{"knock": false, "ldr": 2048, "noise": 30.0, "led": "AVAILABLE", "ts": 10}',
        '{"knock": false, "ldr": -1, "noise": 30.0, "led": "AVAILABLE", "ts": 10}',
        '{"knock": false, "ldr": 400, "noise": 200.0, "led": "AVAILABLE", "ts": 10}',
        '{"knock": false, "ldr": 400, "noise": 35.0, "led": "INVALID", "ts": 10}',
        '{"knock": false, "ldr": 400, "noise": 35.0, "led": "FOCUS", "ts": -5}',
        '{"knock": false, "ldr": 400, "noise": 35.0, "led": "FOCUS", "ts": 5, "extra": 1}',
    ],
)
def test_parse_invalid_sensor_packets_return_none(raw_line: str) -> None:
    """Malformed JSON or out-of-range fields are safely rejected without raising."""
    assert parse_sensor_packet(raw_line) is None


def test_serialize_mode_command() -> None:
    """SET_MODE commands serialize to newline-terminated JSON bytes."""
    focus_bytes = serialize_mode_command(RoomMode.FOCUS)
    assert focus_bytes.endswith(b"\n")
    assert json.loads(focus_bytes.decode("utf-8")) == {
        "cmd": "SET_MODE",
        "mode": "FOCUS",
    }

    available_bytes = serialize_mode_command(RoomMode.AVAILABLE)
    assert available_bytes.endswith(b"\n")
    assert json.loads(available_bytes.decode("utf-8")) == {
        "cmd": "SET_MODE",
        "mode": "AVAILABLE",
    }


def test_hardware_bridge_factory_selection() -> None:
    """Factory creates IoTSimulatorBridge or SerialHardwareBridge based on HARDWARE_MODE."""
    sim_settings = build_test_settings(hardware_mode="simulator", simulator_interval_sec=0.25)
    sim_bridge = create_hardware_bridge(sim_settings)
    assert isinstance(sim_bridge, IoTSimulatorBridge)
    assert sim_bridge.mode == "simulator"
    assert sim_bridge.interval_sec == 0.25

    serial_settings = build_test_settings(
        hardware_mode="serial",
        serial_port="COM9",
        serial_baudrate=115200,
    )
    serial_bridge = create_hardware_bridge(serial_settings)
    assert isinstance(serial_bridge, SerialHardwareBridge)
    assert serial_bridge.mode == "serial"
    assert serial_bridge.get_status()["port"] == "COM9"
    assert serial_bridge.get_status()["baudrate"] == 115200
