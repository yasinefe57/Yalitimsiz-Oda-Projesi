"""Pydantic v2 schemas for InterruptionLog."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import InterruptionType


class InterruptionCreate(BaseModel):
    """Payload to record a new interruption event."""

    model_config = ConfigDict(extra="forbid")

    type: InterruptionType
    severity: float = Field(ge=0.0, le=100.0)
    session_id: int | None = Field(default=None, ge=1)
    source: str = Field(default="sensor", min_length=1, max_length=32)
    details: str | None = Field(default=None, max_length=255)
    timestamp: datetime | None = None


class InterruptionResponse(BaseModel):
    """Serialized representation of InterruptionLog."""

    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: int
    session_id: int | None
    type: InterruptionType
    severity: float
    timestamp: datetime
    source: str
    details: str | None
