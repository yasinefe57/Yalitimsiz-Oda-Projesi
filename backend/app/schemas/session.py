"""Pydantic v2 schemas for FocusSession."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class FocusSessionCreate(BaseModel):
    """Payload to start a new focus session."""

    model_config = ConfigDict(extra="forbid")

    target_duration_minutes: int = Field(default=25, ge=1, le=480)
    mode: str = Field(default="focus", min_length=1, max_length=32)
    notes: str | None = Field(default=None, max_length=500)


class FocusSessionUpdate(BaseModel):
    """Payload to partially update a focus session."""

    model_config = ConfigDict(extra="forbid")

    target_duration_minutes: int | None = Field(default=None, ge=1, le=480)
    mode: str | None = Field(default=None, min_length=1, max_length=32)
    focus_score: float | None = Field(default=None, ge=0.0, le=100.0)
    notes: str | None = Field(default=None, max_length=500)


class FocusSessionStop(BaseModel):
    """Optional payload when stopping an active focus session."""

    model_config = ConfigDict(extra="forbid")

    focus_score: float | None = Field(default=None, ge=0.0, le=100.0)
    notes: str | None = Field(default=None, max_length=500)


class FocusSessionResponse(BaseModel):
    """Serialized representation of FocusSession."""

    model_config = ConfigDict(from_attributes=True, extra="forbid")

    id: int
    started_at: datetime
    ended_at: datetime | None
    target_duration_minutes: int
    mode: str
    focus_score: float | None
    interruption_count: int
    is_active: bool
    notes: str | None
