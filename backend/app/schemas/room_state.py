"""Pydantic v2 schemas for RoomState."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict

from app.models.enums import LedColor, RoomMode


class RoomStateUpdate(BaseModel):
    """Payload for updating room availability status."""

    model_config = ConfigDict(extra="forbid")

    status: RoomMode
    led_color: LedColor | None = None
    active_session_id: int | None = None


class RoomStateResponse(BaseModel):
    """Serialized representation of RoomState."""

    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: int
    status: RoomMode
    led_color: LedColor
    active_session_id: int | None
    updated_at: datetime
