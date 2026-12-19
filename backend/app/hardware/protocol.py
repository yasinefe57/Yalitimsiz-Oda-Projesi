"""Strict Pydantic v2 schemas and helpers for the Arduino <-> Backend JSON protocol."""

import json

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.models.enums import RoomMode


class ArduinoSensorPacket(BaseModel):
    """Telemetry payload sent from Arduino (or Simulator) to Backend.

    Protocol format:
    ``{"knock": bool, "ldr": int, "noise": float, "led": "FOCUS"|"AVAILABLE", "ts": int}``
    """

    model_config = ConfigDict(extra="forbid")

    knock: bool
    ldr: int = Field(ge=0, le=1023)
    noise: float = Field(ge=0.0, le=150.0)
    led: RoomMode
    ts: int = Field(ge=0)


class BackendModeCommand(BaseModel):
    """Mode control command sent from Backend to Arduino.

    Protocol format:
    ``{"cmd": "SET_MODE", "mode": "FOCUS"|"AVAILABLE"}``
    """

    model_config = ConfigDict(extra="forbid")

    cmd: str = Field(default="SET_MODE", pattern=r"^SET_MODE$")
    mode: RoomMode


def parse_sensor_packet(raw_line: str) -> ArduinoSensorPacket | None:
    """Safely parse a single NDJSON line into an ArduinoSensorPacket.

    Returns ``None`` on empty lines, malformed JSON, or schema validation failures.
    """
    cleaned = raw_line.strip()
    if not cleaned:
        return None

    try:
        payload = json.loads(cleaned)
    except json.JSONDecodeError:
        return None

    if not isinstance(payload, dict):
        return None

    try:
        return ArduinoSensorPacket.model_validate(payload)
    except ValidationError:
        return None


def serialize_mode_command(mode: RoomMode) -> bytes:
    """Serialize a SET_MODE command as a newline-terminated UTF-8 JSON payload."""
    command = BackendModeCommand(cmd="SET_MODE", mode=mode)
    return (command.model_dump_json() + "\n").encode("utf-8")
