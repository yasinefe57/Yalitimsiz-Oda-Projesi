"""Pydantic v2 schemas for IoT simulator control and status endpoints."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.hardware.protocol import ArduinoSensorPacket
from app.models.enums import RoomMode


class SimulatorKnockRequest(BaseModel):
    """Payload to trigger a simulated door knock / vibration event."""

    model_config = ConfigDict(extra="forbid")

    intensity: float = Field(default=82.0, ge=0.0, le=150.0)


class SimulatorLightRequest(BaseModel):
    """Payload to set the simulated LDR light sensor value."""

    model_config = ConfigDict(extra="forbid")

    ldr_value: int = Field(ge=0, le=1023)


class SimulatorNoiseRequest(BaseModel):
    """Payload to trigger a simulated ambient noise spike."""

    model_config = ConfigDict(extra="forbid")

    noise_level: float = Field(default=84.0, ge=0.0, le=150.0)


class SimulatorActionResponse(BaseModel):
    """Response returned after triggering a simulator event."""

    action: str
    packet: ArduinoSensorPacket


class SimulatorStatusResponse(BaseModel):
    """Operational status snapshot of the IoT simulator."""

    mode: Literal["simulator"]
    is_running: bool
    is_connected: bool
    led_mode: RoomMode
    interval_sec: float
    base_ldr: int
    current_ldr: int
    base_noise_db: float
    current_noise_db: float
    packets_emitted: int
    last_packet: ArduinoSensorPacket | None
    last_error: str | None
