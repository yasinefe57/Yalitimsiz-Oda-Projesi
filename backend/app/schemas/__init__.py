"""Strict Pydantic v2 request and response schemas."""

from app.schemas.health import HealthResponse
from app.schemas.interruption import InterruptionCreate, InterruptionResponse
from app.schemas.room_state import RoomStateResponse, RoomStateUpdate
from app.schemas.sensor import SensorReadingCreate, SensorReadingResponse
from app.schemas.session import (
    FocusSessionCreate,
    FocusSessionResponse,
    FocusSessionStop,
    FocusSessionUpdate,
)
from app.schemas.simulator import (
    SimulatorActionResponse,
    SimulatorKnockRequest,
    SimulatorLightRequest,
    SimulatorNoiseRequest,
    SimulatorStatusResponse,
)

__all__ = [
    "FocusSessionCreate",
    "FocusSessionResponse",
    "FocusSessionStop",
    "FocusSessionUpdate",
    "HealthResponse",
    "InterruptionCreate",
    "InterruptionResponse",
    "RoomStateResponse",
    "RoomStateUpdate",
    "SensorReadingCreate",
    "SensorReadingResponse",
    "SimulatorActionResponse",
    "SimulatorKnockRequest",
    "SimulatorLightRequest",
    "SimulatorNoiseRequest",
    "SimulatorStatusResponse",
]
