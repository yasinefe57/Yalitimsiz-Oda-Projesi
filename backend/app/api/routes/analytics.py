"""Analytics REST API endpoints."""

from typing import Literal

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy.orm import Session

from app.core.security import verify_api_key
from app.db.database import get_db
from app.schemas.analytics import (
    AnalyticsSummaryResponse,
    HeatmapResponse,
    RecommendationsResponse,
    TrendsResponse,
)
from app.services.analytics import AnalyticsService

router = APIRouter(prefix="/analytics", dependencies=[Depends(verify_api_key)])


@router.get("/summary", response_model=AnalyticsSummaryResponse)
def get_summary(
    days: int | None = Query(default=None, ge=1, le=365),
    db: Session = Depends(get_db),  # noqa: B008
) -> AnalyticsSummaryResponse:
    """Return high-level focus analytics summary, average score, total duration, and streaks."""
    return AnalyticsService(db).summary(days=days)


@router.get("/heatmap", response_model=HeatmapResponse)
def get_heatmap(
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),  # noqa: B008
) -> HeatmapResponse:
    """Return 7 (Mon-Sun) x 24 (hour) interruption heatmap data."""
    return AnalyticsService(db).heatmap(days=days)


@router.get("/trends", response_model=TrendsResponse)
def get_trends(
    period: Literal["daily", "weekly"] = Query(default="daily"),
    days: int = Query(default=14, ge=1, le=365),
    db: Session = Depends(get_db),  # noqa: B008
) -> TrendsResponse:
    """Return daily or weekly focus score and interruption trend series."""
    return AnalyticsService(db).trends(period=period, days=days)


@router.get("/recommendations", response_model=RecommendationsResponse)
def get_recommendations(
    days: int = Query(default=30, ge=1, le=365),
    db: Session = Depends(get_db),  # noqa: B008
) -> RecommendationsResponse:
    """Return personalized focus recommendations, peak hours, and dominant interruption source."""
    return AnalyticsService(db).recommendations(days=days)


@router.get("/export/csv")
def export_csv(
    days: int | None = Query(default=None, ge=1, le=365),
    db: Session = Depends(get_db),  # noqa: B008
) -> Response:
    """Export historical focus sessions and interruption metrics as a downloadable CSV file."""
    csv_content = AnalyticsService(db).export_csv(days=days)
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="odakguard-analytics-report.csv"',
            "Cache-Control": "no-store",
        },
    )
