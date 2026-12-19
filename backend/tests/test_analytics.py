"""Unit and API tests for the Focus Analytics Engine (Phase 3)."""

from __future__ import annotations

import csv
import io
from collections.abc import Generator
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from app.db.database import create_db_engine, init_db
from app.models import FocusSession, InterruptionLog, InterruptionType
from app.services.analytics import (
    AnalyticsService,
    calculate_focus_score,
    calculate_longest_uninterrupted_seconds,
    calculate_recovery_stats,
    calculate_streaks,
)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    """Provide an isolated in-memory SQLAlchemy session for pure service unit tests."""
    engine = create_db_engine("sqlite:///:memory:")
    init_db(bind_engine=engine)
    factory = sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    session = factory()
    try:
        yield session
    finally:
        session.close()


# ---------------------------------------------------------------------------
# Edge-case unit tests for Focus Score, Recovery Time, and Streaks
# ---------------------------------------------------------------------------


def test_focus_score_perfect_zero_interruption_session() -> None:
    """Full target duration with zero interruptions yields a perfect 100.0 score."""
    start = datetime(2026, 6, 1, 9, 0, tzinfo=UTC)
    session = FocusSession(
        id=1,
        started_at=start,
        ended_at=start + timedelta(minutes=25),
        target_duration_minutes=25,
        is_active=False,
        interruption_count=0,
    )
    assert calculate_focus_score(session, []) == 100.0


def test_focus_score_zero_duration_returns_zero() -> None:
    """Zero-duration session edge case safely returns 0.0."""
    start = datetime(2026, 6, 1, 9, 0, tzinfo=UTC)
    session = FocusSession(
        id=1,
        started_at=start,
        ended_at=start,
        target_duration_minutes=25,
        is_active=False,
        interruption_count=0,
    )
    assert calculate_focus_score(session, []) == 0.0
    assert calculate_longest_uninterrupted_seconds(session, []) == 0.0


def test_focus_score_short_session_penalized_vs_full_session() -> None:
    """A very short session scores significantly below a completed target session."""
    start = datetime(2026, 6, 1, 9, 0, tzinfo=UTC)
    short_session = FocusSession(
        id=1,
        started_at=start,
        ended_at=start + timedelta(minutes=2),
        target_duration_minutes=30,
        is_active=False,
        interruption_count=0,
    )
    score = calculate_focus_score(short_session, [])
    assert 0.0 < score < 75.0


def test_focus_score_severity_and_block_length_sensitivity() -> None:
    """Higher interruption severity and shorter uninterrupted blocks lower the focus score."""
    start = datetime(2026, 6, 1, 10, 0, tzinfo=UTC)
    end = start + timedelta(minutes=30)
    session = FocusSession(
        id=1,
        started_at=start,
        ended_at=end,
        target_duration_minutes=30,
        is_active=False,
        interruption_count=2,
    )

    low_sev_clustered = [
        InterruptionLog(
            id=1,
            session_id=1,
            type=InterruptionType.NOISE.value,
            severity=20.0,
            timestamp=start + timedelta(minutes=2),
        ),
        InterruptionLog(
            id=2,
            session_id=1,
            type=InterruptionType.NOISE.value,
            severity=20.0,
            timestamp=start + timedelta(minutes=3),
        ),
    ]
    high_sev_spread = [
        InterruptionLog(
            id=3,
            session_id=1,
            type=InterruptionType.KNOCK.value,
            severity=90.0,
            timestamp=start + timedelta(minutes=10),
        ),
        InterruptionLog(
            id=4,
            session_id=1,
            type=InterruptionType.KNOCK.value,
            severity=90.0,
            timestamp=start + timedelta(minutes=20),
        ),
    ]

    score_low_clustered = calculate_focus_score(session, low_sev_clustered)
    score_high_spread = calculate_focus_score(session, high_sev_spread)
    assert 0.0 <= score_high_spread < score_low_clustered < 100.0


def test_recovery_stats_empty_and_burst_and_unrecovered() -> None:
    """Recovery stats handle empty data, interruption bursts, and unrecovered endings."""
    empty_stats = calculate_recovery_stats([], {})
    assert empty_stats.avg_recovery_seconds == 0.0
    assert empty_stats.recovered_interruptions == 0
    assert empty_stats.unrecovered_interruptions == 0

    start = datetime(2026, 6, 1, 14, 0, tzinfo=UTC)
    session = FocusSession(
        id=10,
        started_at=start,
        ended_at=start + timedelta(minutes=30),
        target_duration_minutes=30,
        is_active=False,
        interruption_count=3,
    )
    # Burst at +5m and +8m (gap 3m < 5m), then quiet until +28m (20m >= 5m -> recovered)
    # Final interruption at +28m (only 2m left < 5m -> unrecovered)
    events = [
        InterruptionLog(
            id=1,
            session_id=10,
            type=InterruptionType.KNOCK.value,
            severity=50.0,
            timestamp=start + timedelta(minutes=5),
        ),
        InterruptionLog(
            id=2,
            session_id=10,
            type=InterruptionType.NOISE.value,
            severity=50.0,
            timestamp=start + timedelta(minutes=8),
        ),
        InterruptionLog(
            id=3,
            session_id=10,
            type=InterruptionType.LIGHT.value,
            severity=40.0,
            timestamp=start + timedelta(minutes=28),
        ),
    ]

    stats = calculate_recovery_stats([session], {10: events}, sustained_block_minutes=5.0)
    assert stats.recovered_interruptions == 2
    assert stats.unrecovered_interruptions == 1
    # Event 1: 180s disruption span + 60s refocus = 240s; Event 2: 0s + 60s = 60s
    assert stats.min_recovery_seconds == 60.0
    assert stats.max_recovery_seconds == 240.0
    assert stats.avg_recovery_seconds == 150.0
    assert stats.median_recovery_seconds == 150.0


def test_streaks_consecutive_and_broken() -> None:
    """Streak calculation handles empty, active consecutive, and broken streaks."""
    now = datetime(2026, 6, 10, 12, 0, tzinfo=UTC)
    assert calculate_streaks([], now=now) == (0, 0)

    # 3-day historical streak (June 1-3) and 2-day current streak (June 9-10)
    dates = [1, 2, 3, 9, 10]
    sessions = [
        FocusSession(
            id=idx,
            started_at=datetime(2026, 6, day, 9, 0, tzinfo=UTC),
            ended_at=datetime(2026, 6, day, 9, 30, tzinfo=UTC),
            target_duration_minutes=30,
            is_active=False,
        )
        for idx, day in enumerate(dates, start=1)
    ]
    current, longest = calculate_streaks(sessions, now=now)
    assert current == 2
    assert longest == 3

    # Broken streak (last session 3 days ago)
    later = datetime(2026, 6, 15, 12, 0, tzinfo=UTC)
    current_broken, longest_broken = calculate_streaks(sessions, now=later)
    assert current_broken == 0
    assert longest_broken == 3


# ---------------------------------------------------------------------------
# Service integration tests (heatmap, trends, recommendations, CSV)
# ---------------------------------------------------------------------------


def test_analytics_service_rich_dataset(db_session: Session) -> None:
    """AnalyticsService computes accurate summary, heatmap, trends, recommendations, and CSV."""
    now = datetime(2026, 6, 10, 18, 0, tzinfo=UTC)  # Wednesday

    # Morning high-focus session (09:00 UTC) with 0 interruptions
    s1 = FocusSession(
        started_at=datetime(2026, 6, 9, 9, 0, tzinfo=UTC),
        ended_at=datetime(2026, 6, 9, 9, 30, tzinfo=UTC),
        target_duration_minutes=30,
        mode="deep_work",
        is_active=False,
        interruption_count=0,
        notes="Clean morning block",
    )
    # Afternoon interrupted session (15:00 UTC) with 3 knocks and formula-like note
    s2 = FocusSession(
        started_at=datetime(2026, 6, 10, 15, 0, tzinfo=UTC),
        ended_at=datetime(2026, 6, 10, 15, 30, tzinfo=UTC),
        target_duration_minutes=30,
        mode="pomodoro",
        is_active=False,
        interruption_count=3,
        notes="=SUM(A1:A5) risky note",
    )
    db_session.add_all([s1, s2])
    db_session.flush()

    db_session.add_all(
        [
            InterruptionLog(
                session_id=s2.id,
                type=InterruptionType.KNOCK.value,
                severity=80.0,
                timestamp=datetime(2026, 6, 10, 15, 5, tzinfo=UTC),
            ),
            InterruptionLog(
                session_id=s2.id,
                type=InterruptionType.KNOCK.value,
                severity=70.0,
                timestamp=datetime(2026, 6, 10, 15, 12, tzinfo=UTC),
            ),
            InterruptionLog(
                session_id=s2.id,
                type=InterruptionType.NOISE.value,
                severity=60.0,
                timestamp=datetime(2026, 6, 10, 15, 20, tzinfo=UTC),
            ),
        ]
    )
    db_session.commit()

    service = AnalyticsService(db_session, now=now)

    # Summary
    summary = service.summary()
    assert summary.total_sessions == 2
    assert summary.completed_sessions == 2
    assert summary.active_sessions == 0
    assert summary.total_focus_minutes == 60.0
    assert summary.best_focus_score == 100.0
    assert summary.average_focus_score < 100.0
    assert summary.total_interruptions == 3
    assert summary.interruptions_by_type == {"knock": 2, "light": 0, "noise": 1}
    assert summary.current_streak_days == 2
    assert summary.longest_streak_days == 2
    assert summary.longest_uninterrupted_minutes == 30.0

    # Heatmap (Wednesday = index 2, hour = 15)
    heatmap = service.heatmap(days=30)
    assert len(heatmap.matrix) == 7
    assert all(len(row) == 24 for row in heatmap.matrix)
    assert heatmap.matrix[2][15] == 3
    assert heatmap.max_count == 3
    assert heatmap.peak_day == "Wed"
    assert heatmap.peak_hour == 15
    assert heatmap.total_interruptions == 3

    # Daily & Weekly Trends
    daily = service.trends(period="daily", days=14)
    assert len(daily.points) == 2
    assert daily.points[0].label == "2026-06-09"
    assert daily.points[0].average_focus_score == 100.0
    assert daily.points[1].label == "2026-06-10"
    assert daily.points[1].interruption_count == 3
    assert daily.points[1].knock_count == 2
    assert daily.points[1].noise_count == 1

    weekly = service.trends(period="weekly", days=14)
    assert len(weekly.points) == 1
    assert weekly.points[0].session_count == 2
    assert weekly.points[0].total_focus_minutes == 60.0

    # Recommendations
    recs = service.recommendations(days=30)
    assert recs.best_focus_hours[0].hour == 9
    assert recs.worst_interruption_hours[0].hour == 15
    assert recs.dominant_interruption_source == "knock"
    assert len(recs.recommendations) >= 2
    assert any(item.category == "environment" for item in recs.recommendations)
    assert any(item.category == "schedule" for item in recs.recommendations)

    # CSV Export & formula injection sanitization
    csv_text = service.export_csv()
    rows = list(csv.DictReader(io.StringIO(csv_text)))
    assert len(rows) == 2
    assert rows[0]["focus_score"] == "100.00"
    assert rows[1]["knock_count"] == "2"
    assert rows[1]["noise_count"] == "1"
    assert rows[1]["notes"] == "'=SUM(A1:A5) risky note"


# ---------------------------------------------------------------------------
# REST API tests (empty DB safe defaults, auth, and populated responses)
# ---------------------------------------------------------------------------


def test_analytics_endpoints_require_api_key(client: TestClient) -> None:
    """All analytics endpoints reject unauthenticated requests."""
    endpoints = [
        "/api/v1/analytics/summary",
        "/api/v1/analytics/heatmap",
        "/api/v1/analytics/trends",
        "/api/v1/analytics/recommendations",
        "/api/v1/analytics/export/csv",
    ]
    for path in endpoints:
        resp = client.get(path)
        assert resp.status_code == 401


def test_analytics_endpoints_safe_defaults_on_empty_db(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    """Empty database returns safe 0 / empty-list defaults across all analytics endpoints."""
    summary_resp = client.get("/api/v1/analytics/summary", headers=auth_headers)
    assert summary_resp.status_code == 200
    summary = summary_resp.json()
    assert summary["total_sessions"] == 0
    assert summary["average_focus_score"] == 0.0
    assert summary["total_focus_minutes"] == 0.0
    assert summary["current_streak_days"] == 0
    assert summary["interruptions_by_type"] == {"knock": 0, "light": 0, "noise": 0}
    assert summary["recovery"]["avg_recovery_seconds"] == 0.0

    heatmap_resp = client.get("/api/v1/analytics/heatmap", headers=auth_headers)
    assert heatmap_resp.status_code == 200
    heatmap = heatmap_resp.json()
    assert len(heatmap["matrix"]) == 7
    assert all(len(row) == 24 and all(cell == 0 for cell in row) for row in heatmap["matrix"])
    assert heatmap["max_count"] == 0
    assert heatmap["total_interruptions"] == 0
    assert heatmap["peak_day"] is None
    assert heatmap["peak_hour"] is None

    trends_resp = client.get(
        "/api/v1/analytics/trends?period=weekly&days=30",
        headers=auth_headers,
    )
    assert trends_resp.status_code == 200
    trends = trends_resp.json()
    assert trends["period"] == "weekly"
    assert trends["points"] == []

    recs_resp = client.get("/api/v1/analytics/recommendations", headers=auth_headers)
    assert recs_resp.status_code == 200
    recs = recs_resp.json()
    assert recs["best_focus_hours"] == []
    assert recs["worst_interruption_hours"] == []
    assert recs["dominant_interruption_source"] is None
    assert recs["recommendations"] == []

    csv_resp = client.get("/api/v1/analytics/export/csv", headers=auth_headers)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "odakguard-analytics-report.csv" in csv_resp.headers["content-disposition"]
    lines = [line for line in csv_resp.text.splitlines() if line.strip()]
    assert len(lines) == 1
    assert "session_id" in lines[0]


def test_analytics_endpoints_with_live_api_data(
    client: TestClient, auth_headers: dict[str, str]
) -> None:
    """Creating sessions and interruptions via REST API reflects immediately in analytics."""
    session_resp = client.post(
        "/api/v1/sessions",
        headers=auth_headers,
        json={"target_duration_minutes": 25, "mode": "pomodoro", "notes": "API test session"},
    )
    assert session_resp.status_code == 201
    session_id = session_resp.json()["id"]

    int_resp = client.post(
        "/api/v1/interruptions",
        headers=auth_headers,
        json={"type": "light", "severity": 65.0, "details": "Hallway light flashed"},
    )
    assert int_resp.status_code == 201

    stop_resp = client.post(f"/api/v1/sessions/{session_id}/stop", headers=auth_headers)
    assert stop_resp.status_code == 200

    summary = client.get("/api/v1/analytics/summary", headers=auth_headers).json()
    assert summary["total_sessions"] == 1
    assert summary["completed_sessions"] == 1
    assert summary["total_interruptions"] == 1
    assert summary["interruptions_by_type"]["light"] == 1
    assert summary["current_streak_days"] == 1

    heatmap = client.get("/api/v1/analytics/heatmap", headers=auth_headers).json()
    assert heatmap["total_interruptions"] == 1
    assert heatmap["max_count"] == 1

    trends = client.get("/api/v1/analytics/trends?period=daily", headers=auth_headers).json()
    assert len(trends["points"]) == 1
    assert trends["points"][0]["light_count"] == 1

    recs = client.get("/api/v1/analytics/recommendations", headers=auth_headers).json()
    assert recs["dominant_interruption_source"] == "light"
    assert len(recs["recommendations"]) >= 1

    csv_resp = client.get("/api/v1/analytics/export/csv", headers=auth_headers)
    assert csv_resp.status_code == 200
    rows = list(csv.DictReader(io.StringIO(csv_resp.text)))
    assert len(rows) == 1
    assert rows[0]["session_id"] == str(session_id)
    assert rows[0]["light_count"] == "1"
    assert rows[0]["notes"] == "API test session"
