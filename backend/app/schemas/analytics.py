"""Pydantic v2 schemas for focus analytics endpoints."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class RecoveryStatsResponse(BaseModel):
    """Focus recovery time statistics after interruptions."""

    model_config = ConfigDict(extra="forbid")

    avg_recovery_seconds: float = Field(default=0.0, ge=0.0)
    median_recovery_seconds: float = Field(default=0.0, ge=0.0)
    min_recovery_seconds: float = Field(default=0.0, ge=0.0)
    max_recovery_seconds: float = Field(default=0.0, ge=0.0)
    recovered_interruptions: int = Field(default=0, ge=0)
    unrecovered_interruptions: int = Field(default=0, ge=0)


class AnalyticsSummaryResponse(BaseModel):
    """High-level focus performance summary."""

    model_config = ConfigDict(extra="forbid")

    total_sessions: int = Field(default=0, ge=0)
    completed_sessions: int = Field(default=0, ge=0)
    active_sessions: int = Field(default=0, ge=0)
    total_focus_minutes: float = Field(default=0.0, ge=0.0)
    average_focus_score: float = Field(default=0.0, ge=0.0, le=100.0)
    best_focus_score: float = Field(default=0.0, ge=0.0, le=100.0)
    total_interruptions: int = Field(default=0, ge=0)
    interruptions_by_type: dict[str, int] = Field(
        default_factory=lambda: {"knock": 0, "light": 0, "noise": 0}
    )
    current_streak_days: int = Field(default=0, ge=0)
    longest_streak_days: int = Field(default=0, ge=0)
    average_session_minutes: float = Field(default=0.0, ge=0.0)
    longest_uninterrupted_minutes: float = Field(default=0.0, ge=0.0)
    recovery: RecoveryStatsResponse = Field(default_factory=RecoveryStatsResponse)


class HeatmapCell(BaseModel):
    """Single day-of-week x hour cell in the interruption heatmap."""

    model_config = ConfigDict(extra="forbid")

    day_of_week: int = Field(ge=0, le=6)
    day_name: str
    hour: int = Field(ge=0, le=23)
    count: int = Field(default=0, ge=0)
    avg_severity: float = Field(default=0.0, ge=0.0, le=100.0)
    intensity: float = Field(default=0.0, ge=0.0, le=1.0)


class HeatmapResponse(BaseModel):
    """7x24 interruption heatmap response."""

    model_config = ConfigDict(extra="forbid")

    days: list[str]
    hours: list[int]
    matrix: list[list[int]]
    cells: list[HeatmapCell]
    max_count: int = Field(default=0, ge=0)
    total_interruptions: int = Field(default=0, ge=0)
    peak_day: str | None = None
    peak_hour: int | None = None


class TrendPoint(BaseModel):
    """Aggregated focus and interruption metrics for one time bucket."""

    model_config = ConfigDict(extra="forbid")

    label: str
    start_date: str
    end_date: str
    session_count: int = Field(default=0, ge=0)
    total_focus_minutes: float = Field(default=0.0, ge=0.0)
    average_focus_score: float = Field(default=0.0, ge=0.0, le=100.0)
    interruption_count: int = Field(default=0, ge=0)
    knock_count: int = Field(default=0, ge=0)
    light_count: int = Field(default=0, ge=0)
    noise_count: int = Field(default=0, ge=0)


class TrendsResponse(BaseModel):
    """Daily or weekly focus and interruption trend series."""

    model_config = ConfigDict(extra="forbid")

    period: Literal["daily", "weekly"]
    days: int = Field(ge=1, le=365)
    points: list[TrendPoint] = Field(default_factory=list)


class HourPerformance(BaseModel):
    """Focus performance aggregated by hour of day."""

    model_config = ConfigDict(extra="forbid")

    hour: int = Field(ge=0, le=23)
    average_focus_score: float = Field(ge=0.0, le=100.0)
    session_count: int = Field(ge=1)
    average_interruptions: float = Field(ge=0.0)


class HourInterruptionSummary(BaseModel):
    """Interruption concentration aggregated by hour of day."""

    model_config = ConfigDict(extra="forbid")

    hour: int = Field(ge=0, le=23)
    interruption_count: int = Field(ge=1)
    average_severity: float = Field(ge=0.0, le=100.0)


class RecommendationItem(BaseModel):
    """Single actionable smart focus recommendation."""

    model_config = ConfigDict(extra="forbid")

    category: Literal["schedule", "environment", "recovery", "habit"]
    priority: Literal["high", "medium", "low"]
    title: str
    description: str
    metric_hint: str | None = None


class RecommendationsResponse(BaseModel):
    """Smart recommendation engine output."""

    model_config = ConfigDict(extra="forbid")

    best_focus_hours: list[HourPerformance] = Field(default_factory=list)
    worst_interruption_hours: list[HourInterruptionSummary] = Field(default_factory=list)
    dominant_interruption_source: str | None = None
    interruption_breakdown: dict[str, int] = Field(
        default_factory=lambda: {"knock": 0, "light": 0, "noise": 0}
    )
    recommendations: list[RecommendationItem] = Field(default_factory=list)
