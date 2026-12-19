"""Strict Pydantic v2 request and response schemas."""

from app.schemas.analytics import (
    AnalyticsSummaryResponse,
    HeatmapCell,
    HeatmapResponse,
    HourInterruptionSummary,
    HourPerformance,
    RecommendationItem,
    RecommendationsResponse,
    RecoveryStatsResponse,
    TrendPoint,
    TrendsResponse,
)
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
    "AnalyticsSummaryResponse",
    "FocusSessionCreate",
    "FocusSessionResponse",
    "FocusSessionStop",
    "FocusSessionUpdate",
    "HealthResponse",
    "HeatmapCell",
    "HeatmapResponse",
    "HourInterruptionSummary",
    "HourPerformance",
    "InterruptionCreate",
    "InterruptionResponse",
    "RecommendationItem",
    "RecommendationsResponse",
    "RecoveryStatsResponse",
    "RoomStateResponse",
    "RoomStateUpdate",
    "SensorReadingCreate",
    "SensorReadingResponse",
    "SimulatorActionResponse",
    "SimulatorKnockRequest",
    "SimulatorLightRequest",
    "SimulatorNoiseRequest",
    "SimulatorStatusResponse",
    "TrendPoint",
    "TrendsResponse",
]
