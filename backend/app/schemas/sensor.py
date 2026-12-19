"""Pydantic v2 schemas for SensorReading."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import RoomMode


class SensorReadingCreate(BaseModel):
    """Payload to store a new sensor reading."""

    model_config = ConfigDict(extra="forbid")

    noise_level: float = Field(ge=0.0, le=150.0)
    knock_detected: bool = False
    ldr_value: int = Field(ge=0, le=1023)
    led_status: RoomMode
    timestamp: datetime | None = None


class SensorReadingResponse(BaseModel):
    """Serialized representation of SensorReading."""

    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: int
    noise_level: float
    knock_detected: bool
    ldr_value: int
    led_status: RoomMode
    timestamp: datetime
