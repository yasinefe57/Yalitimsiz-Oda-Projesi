"""Focus Analytics Engine: scoring, heatmaps, recovery stats, trends, recommendations, CSV."""

from __future__ import annotations

import csv
import io
from collections import defaultdict
from collections.abc import Sequence
from datetime import UTC, date, datetime, timedelta
from statistics import median
from typing import Literal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import FocusSession, InterruptionLog, InterruptionType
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

DAY_NAMES: tuple[str, ...] = ("Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun")
DEFAULT_SUSTAINED_BLOCK_MINUTES = 5.0
MAX_COGNITIVE_REFOCUS_SECONDS = 120.0
CSV_FORMULA_PREFIXES = ("=", "+", "-", "@", "\t", "\r")


def _ensure_utc(dt: datetime) -> datetime:
    """Normalize naive or timezone-aware datetimes to UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _session_bounds(session: FocusSession, now: datetime) -> tuple[datetime, datetime]:
    """Return normalized (start, end) UTC bounds for a focus session."""
    start = _ensure_utc(session.started_at)
    end = _ensure_utc(session.ended_at) if session.ended_at is not None else now
    if end < start:
        end = start
    return start, end


def _session_duration_seconds(session: FocusSession, now: datetime) -> float:
    """Return non-negative duration of a session in seconds."""
    start, end = _session_bounds(session, now)
    return max(0.0, (end - start).total_seconds())


def _sorted_clamped_timestamps(
    start: datetime,
    end: datetime,
    interruptions: Sequence[InterruptionLog],
) -> list[datetime]:
    """Extract sorted interruption timestamps clamped within [start, end]."""
    points: list[datetime] = []
    for item in interruptions:
        ts = _ensure_utc(item.timestamp)
        if ts < start:
            ts = start
        elif ts > end:
            ts = end
        points.append(ts)
    points.sort()
    return points


def calculate_longest_uninterrupted_seconds(
    session: FocusSession,
    interruptions: Sequence[InterruptionLog],
    now: datetime | None = None,
) -> float:
    """Compute the longest uninterrupted focus block in seconds for a session."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    start, end = _session_bounds(session, ref_now)
    total_seconds = (end - start).total_seconds()
    if total_seconds <= 0.0:
        return 0.0

    if not interruptions:
        return total_seconds

    points = _sorted_clamped_timestamps(start, end, interruptions)
    boundaries = [start, *points, end]
    longest = 0.0
    for idx in range(len(boundaries) - 1):
        span = (boundaries[idx + 1] - boundaries[idx]).total_seconds()
        if span > longest:
            longest = span
    return longest


def calculate_focus_score(
    session: FocusSession,
    interruptions: Sequence[InterruptionLog],
    now: datetime | None = None,
) -> float:
    """Compute a weighted 0-100 focus score for a session.

    Weights:
      - Duration completion vs target (25%)
      - Interruption frequency relative to session length (30%)
      - Interruption severity impact (20%)
      - Longest uninterrupted focus block continuity & ratio (25%)
    """
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    actual_seconds = _session_duration_seconds(session, ref_now)
    if actual_seconds <= 0.0:
        return 0.0

    target_seconds = max(60.0, float(session.target_duration_minutes) * 60.0)
    actual_minutes = actual_seconds / 60.0

    # 1. Duration completion score (0-100)
    completion_ratio = min(1.0, actual_seconds / target_seconds)
    duration_score = completion_ratio * 100.0

    # 2. Interruption frequency score (0-100)
    interruption_count = max(len(interruptions), max(0, session.interruption_count))
    if interruption_count == 0:
        frequency_score = 100.0
    else:
        effective_half_hours = max(actual_minutes / 30.0, 0.5)
        rate_per_half_hour = interruption_count / effective_half_hours
        frequency_score = max(0.0, 100.0 - rate_per_half_hour * 18.0)

    # 3. Interruption severity score (0-100)
    if interruption_count == 0:
        severity_score = 100.0
    elif interruptions:
        avg_severity = sum(min(max(item.severity, 0.0), 100.0) for item in interruptions) / len(
            interruptions
        )
        severity_score = max(0.0, 100.0 - avg_severity)
    else:
        severity_score = 50.0

    # 4. Longest uninterrupted block score (0-100)
    longest_block_seconds = calculate_longest_uninterrupted_seconds(
        session,
        interruptions,
        now=ref_now,
    )
    continuity_ratio = min(1.0, longest_block_seconds / actual_seconds)
    target_block_ratio = min(1.0, longest_block_seconds / target_seconds)
    block_score = (0.5 * continuity_ratio + 0.5 * target_block_ratio) * 100.0

    weighted = (
        0.25 * duration_score
        + 0.30 * frequency_score
        + 0.20 * severity_score
        + 0.25 * block_score
    )
    return round(min(100.0, max(0.0, weighted)), 2)


def calculate_recovery_stats(
    sessions: Sequence[FocusSession],
    interruptions_by_session: dict[int, list[InterruptionLog]],
    sustained_block_minutes: float = DEFAULT_SUSTAINED_BLOCK_MINUTES,
    now: datetime | None = None,
) -> RecoveryStatsResponse:
    """Calculate recovery time statistics after interruptions across sessions.

    For each interruption inside a session, recovery time measures the elapsed
    disruption span until the user re-enters a sustained uninterrupted focus
    block (>= sustained_block_minutes), plus a severity-proportional cognitive
    refocus component (0-120s). Interruptions followed by no sustained block
    before session end are counted as unrecovered.
    """
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    threshold_seconds = max(1.0, sustained_block_minutes * 60.0)

    recovery_durations: list[float] = []
    unrecovered_count = 0

    for session in sessions:
        session_interruptions = interruptions_by_session.get(session.id, [])
        if not session_interruptions:
            continue

        start, end = _session_bounds(session, ref_now)
        if end <= start:
            unrecovered_count += len(session_interruptions)
            continue

        sorted_events = sorted(
            session_interruptions,
            key=lambda item: _ensure_utc(item.timestamp),
        )
        clamped_times: list[datetime] = []
        for item in sorted_events:
            ts = _ensure_utc(item.timestamp)
            clamped_times.append(min(max(ts, start), end))

        count = len(sorted_events)
        for idx in range(count):
            event_time = clamped_times[idx]
            severity = min(max(sorted_events[idx].severity, 0.0), 100.0)
            cognitive_refocus = (severity / 100.0) * MAX_COGNITIVE_REFOCUS_SECONDS

            recovered_at: datetime | None = None
            for next_idx in range(idx, count):
                gap_start = clamped_times[next_idx]
                gap_end = clamped_times[next_idx + 1] if next_idx + 1 < count else end
                if (gap_end - gap_start).total_seconds() >= threshold_seconds:
                    recovered_at = gap_start
                    break

            if recovered_at is None:
                unrecovered_count += 1
            else:
                disruption_span = max(0.0, (recovered_at - event_time).total_seconds())
                recovery_durations.append(round(disruption_span + cognitive_refocus, 2))

    if not recovery_durations:
        return RecoveryStatsResponse(
            avg_recovery_seconds=0.0,
            median_recovery_seconds=0.0,
            min_recovery_seconds=0.0,
            max_recovery_seconds=0.0,
            recovered_interruptions=0,
            unrecovered_interruptions=unrecovered_count,
        )

    return RecoveryStatsResponse(
        avg_recovery_seconds=round(sum(recovery_durations) / len(recovery_durations), 2),
        median_recovery_seconds=round(float(median(recovery_durations)), 2),
        min_recovery_seconds=round(min(recovery_durations), 2),
        max_recovery_seconds=round(max(recovery_durations), 2),
        recovered_interruptions=len(recovery_durations),
        unrecovered_interruptions=unrecovered_count,
    )


def calculate_streaks(
    sessions: Sequence[FocusSession],
    now: datetime | None = None,
) -> tuple[int, int]:
    """Compute (current_streak_days, longest_streak_days) from session start dates."""
    if not sessions:
        return 0, 0

    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    today: date = ref_now.date()

    unique_dates = sorted({_ensure_utc(item.started_at).date() for item in sessions})
    if not unique_dates:
        return 0, 0

    longest_streak = 1
    running = 1
    for idx in range(1, len(unique_dates)):
        if (unique_dates[idx] - unique_dates[idx - 1]).days == 1:
            running += 1
            if running > longest_streak:
                longest_streak = running
        else:
            running = 1

    date_set = set(unique_dates)
    if today in date_set:
        anchor = today
    elif (today - timedelta(days=1)) in date_set:
        anchor = today - timedelta(days=1)
    else:
        return 0, longest_streak

    current_streak = 0
    cursor = anchor
    while cursor in date_set:
        current_streak += 1
        cursor -= timedelta(days=1)

    return current_streak, longest_streak


def _empty_interruption_breakdown() -> dict[str, int]:
    return {
        InterruptionType.KNOCK.value: 0,
        InterruptionType.LIGHT.value: 0,
        InterruptionType.NOISE.value: 0,
    }


def _group_interruptions_by_session(
    interruptions: Sequence[InterruptionLog],
) -> dict[int, list[InterruptionLog]]:
    grouped: dict[int, list[InterruptionLog]] = defaultdict(list)
    for item in interruptions:
        if item.session_id is not None:
            grouped[item.session_id].append(item)
    return grouped


def _fetch_sessions_and_interruptions(
    db: Session,
    days: int | None = None,
    now: datetime | None = None,
) -> tuple[list[FocusSession], list[InterruptionLog]]:
    """Query sessions and interruptions, optionally filtered by rolling day window."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    cutoff = ref_now - timedelta(days=days) if days is not None else None

    session_stmt = select(FocusSession).order_by(
        FocusSession.started_at.asc(), FocusSession.id.asc()
    )
    interruption_stmt = select(InterruptionLog).order_by(
        InterruptionLog.timestamp.asc(), InterruptionLog.id.asc()
    )

    if cutoff is not None:
        session_stmt = session_stmt.where(FocusSession.started_at >= cutoff)
        interruption_stmt = interruption_stmt.where(InterruptionLog.timestamp >= cutoff)

    sessions = list(db.scalars(session_stmt).all())
    interruptions = list(db.scalars(interruption_stmt).all())
    return sessions, interruptions


def get_analytics_summary(
    db: Session,
    days: int | None = None,
    now: datetime | None = None,
) -> AnalyticsSummaryResponse:
    """Build the high-level analytics summary across sessions and interruptions."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    sessions, interruptions = _fetch_sessions_and_interruptions(db, days=days, now=ref_now)

    breakdown = _empty_interruption_breakdown()
    for item in interruptions:
        if item.type in breakdown:
            breakdown[item.type] += 1
        else:
            breakdown[item.type] = 1

    if not sessions:
        return AnalyticsSummaryResponse(
            total_interruptions=len(interruptions),
            interruptions_by_type=breakdown,
        )

    grouped = _group_interruptions_by_session(interruptions)
    scores: list[float] = []
    durations_minutes: list[float] = []
    longest_uninterrupted_minutes = 0.0
    completed_count = 0
    active_count = 0

    for session in sessions:
        session_interruptions = grouped.get(session.id, [])
        duration_sec = _session_duration_seconds(session, ref_now)
        durations_minutes.append(duration_sec / 60.0)

        score = calculate_focus_score(session, session_interruptions, now=ref_now)
        scores.append(score)

        longest_sec = calculate_longest_uninterrupted_seconds(
            session, session_interruptions, now=ref_now
        )
        longest_uninterrupted_minutes = max(longest_uninterrupted_minutes, longest_sec / 60.0)

        if session.is_active:
            active_count += 1
        else:
            completed_count += 1

    total_focus_minutes = sum(durations_minutes)
    current_streak, longest_streak = calculate_streaks(sessions, now=ref_now)
    recovery = calculate_recovery_stats(sessions, grouped, now=ref_now)

    return AnalyticsSummaryResponse(
        total_sessions=len(sessions),
        completed_sessions=completed_count,
        active_sessions=active_count,
        total_focus_minutes=round(total_focus_minutes, 2),
        average_focus_score=round(sum(scores) / len(scores), 2) if scores else 0.0,
        best_focus_score=round(max(scores), 2) if scores else 0.0,
        total_interruptions=len(interruptions),
        interruptions_by_type=breakdown,
        current_streak_days=current_streak,
        longest_streak_days=longest_streak,
        average_session_minutes=round(total_focus_minutes / len(sessions), 2),
        longest_uninterrupted_minutes=round(longest_uninterrupted_minutes, 2),
        recovery=recovery,
    )


def build_interruption_heatmap(
    db: Session,
    days: int = 30,
    now: datetime | None = None,
) -> HeatmapResponse:
    """Build a 7 (Mon-Sun) x 24 (0-23h) interruption frequency and severity heatmap."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    _, interruptions = _fetch_sessions_and_interruptions(db, days=days, now=ref_now)

    counts: list[list[int]] = [[0 for _ in range(24)] for _ in range(7)]
    severity_sums: list[list[float]] = [[0.0 for _ in range(24)] for _ in range(7)]

    for item in interruptions:
        ts = _ensure_utc(item.timestamp)
        day_idx = ts.weekday()
        hour_idx = ts.hour
        counts[day_idx][hour_idx] += 1
        severity_sums[day_idx][hour_idx] += min(max(item.severity, 0.0), 100.0)

    max_count = 0
    peak_day: str | None = None
    peak_hour: int | None = None

    for day_idx in range(7):
        for hour_idx in range(24):
            cell_count = counts[day_idx][hour_idx]
            if cell_count > max_count:
                max_count = cell_count
                peak_day = DAY_NAMES[day_idx]
                peak_hour = hour_idx

    cells: list[HeatmapCell] = []
    for day_idx in range(7):
        for hour_idx in range(24):
            cell_count = counts[day_idx][hour_idx]
            avg_sev = round(severity_sums[day_idx][hour_idx] / cell_count, 2) if cell_count else 0.0
            intensity = round(cell_count / max_count, 4) if max_count > 0 else 0.0
            cells.append(
                HeatmapCell(
                    day_of_week=day_idx,
                    day_name=DAY_NAMES[day_idx],
                    hour=hour_idx,
                    count=cell_count,
                    avg_severity=avg_sev,
                    intensity=intensity,
                )
            )

    return HeatmapResponse(
        days=list(DAY_NAMES),
        hours=list(range(24)),
        matrix=counts,
        cells=cells,
        max_count=max_count,
        total_interruptions=len(interruptions),
        peak_day=peak_day,
        peak_hour=peak_hour,
    )


def _bucket_key_and_bounds(
    dt: datetime,
    period: Literal["daily", "weekly"],
) -> tuple[str, str, str]:
    d = _ensure_utc(dt).date()
    if period == "daily":
        iso = d.isoformat()
        return iso, iso, iso

    iso_year, iso_week, _ = d.isocalendar()
    week_start = d - timedelta(days=d.weekday())
    week_end = week_start + timedelta(days=6)
    label = f"{iso_year}-W{iso_week:02d}"
    return label, week_start.isoformat(), week_end.isoformat()


def get_analytics_trends(
    db: Session,
    period: Literal["daily", "weekly"] = "daily",
    days: int = 14,
    now: datetime | None = None,
) -> TrendsResponse:
    """Aggregate focus score, focus duration, and interruptions into daily or weekly buckets."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    sessions, interruptions = _fetch_sessions_and_interruptions(db, days=days, now=ref_now)

    if not sessions and not interruptions:
        return TrendsResponse(period=period, days=days, points=[])

    grouped_interruptions = _group_interruptions_by_session(interruptions)
    buckets: dict[str, dict[str, object]] = {}

    def _ensure_bucket(dt: datetime) -> dict[str, object]:
        label, start_str, end_str = _bucket_key_and_bounds(dt, period)
        if label not in buckets:
            buckets[label] = {
                "label": label,
                "start_date": start_str,
                "end_date": end_str,
                "session_count": 0,
                "total_focus_minutes": 0.0,
                "scores": [],
                "interruption_count": 0,
                "knock_count": 0,
                "light_count": 0,
                "noise_count": 0,
            }
        return buckets[label]

    for session in sessions:
        bucket = _ensure_bucket(session.started_at)
        session_interruptions = grouped_interruptions.get(session.id, [])
        duration_min = _session_duration_seconds(session, ref_now) / 60.0
        score = calculate_focus_score(session, session_interruptions, now=ref_now)

        bucket["session_count"] = int(bucket["session_count"]) + 1  # type: ignore[arg-type]
        bucket["total_focus_minutes"] = (
            float(bucket["total_focus_minutes"]) + duration_min  # type: ignore[arg-type]
        )
        scores_list: list[float] = bucket["scores"]  # type: ignore[assignment]
        scores_list.append(score)

    for item in interruptions:
        bucket = _ensure_bucket(item.timestamp)
        bucket["interruption_count"] = (
            int(bucket["interruption_count"]) + 1  # type: ignore[arg-type]
        )
        if item.type == InterruptionType.KNOCK.value:
            bucket["knock_count"] = int(bucket["knock_count"]) + 1  # type: ignore[arg-type]
        elif item.type == InterruptionType.LIGHT.value:
            bucket["light_count"] = int(bucket["light_count"]) + 1  # type: ignore[arg-type]
        elif item.type == InterruptionType.NOISE.value:
            bucket["noise_count"] = int(bucket["noise_count"]) + 1  # type: ignore[arg-type]

    points: list[TrendPoint] = []
    for label in sorted(buckets.keys()):
        b = buckets[label]
        scores_list = b["scores"]  # type: ignore[assignment]
        avg_score = round(sum(scores_list) / len(scores_list), 2) if scores_list else 0.0
        points.append(
            TrendPoint(
                label=str(b["label"]),
                start_date=str(b["start_date"]),
                end_date=str(b["end_date"]),
                session_count=int(b["session_count"]),  # type: ignore[arg-type]
                total_focus_minutes=round(float(b["total_focus_minutes"]), 2),  # type: ignore[arg-type]
                average_focus_score=avg_score,
                interruption_count=int(b["interruption_count"]),  # type: ignore[arg-type]
                knock_count=int(b["knock_count"]),  # type: ignore[arg-type]
                light_count=int(b["light_count"]),  # type: ignore[arg-type]
                noise_count=int(b["noise_count"]),  # type: ignore[arg-type]
            )
        )

    return TrendsResponse(period=period, days=days, points=points)


def generate_recommendations(
    db: Session,
    days: int = 30,
    now: datetime | None = None,
) -> RecommendationsResponse:
    """Generate personalized focus recommendations from historical sessions and interruptions."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    sessions, interruptions = _fetch_sessions_and_interruptions(db, days=days, now=ref_now)

    breakdown = _empty_interruption_breakdown()
    for item in interruptions:
        if item.type in breakdown:
            breakdown[item.type] += 1
        else:
            breakdown[item.type] = 1

    if not sessions and not interruptions:
        return RecommendationsResponse(
            best_focus_hours=[],
            worst_interruption_hours=[],
            dominant_interruption_source=None,
            interruption_breakdown=breakdown,
            recommendations=[],
        )

    grouped = _group_interruptions_by_session(interruptions)

    # Aggregate session performance by starting hour
    hour_scores: dict[int, list[float]] = defaultdict(list)
    hour_session_interruptions: dict[int, list[int]] = defaultdict(list)
    for session in sessions:
        hour = _ensure_utc(session.started_at).hour
        session_interruptions = grouped.get(session.id, [])
        score = calculate_focus_score(session, session_interruptions, now=ref_now)
        hour_scores[hour].append(score)
        hour_session_interruptions[hour].append(
            max(len(session_interruptions), max(0, session.interruption_count))
        )

    best_hours = [
        HourPerformance(
            hour=hour,
            average_focus_score=round(sum(scores) / len(scores), 2),
            session_count=len(scores),
            average_interruptions=round(
                sum(hour_session_interruptions[hour]) / len(hour_session_interruptions[hour]),
                2,
            ),
        )
        for hour, scores in hour_scores.items()
    ]
    best_hours.sort(
        key=lambda item: (
            -item.average_focus_score,
            item.average_interruptions,
            -item.session_count,
        )
    )
    top_best_hours = best_hours[:3]

    # Aggregate interruptions by hour
    hour_int_counts: dict[int, int] = defaultdict(int)
    hour_int_severities: dict[int, list[float]] = defaultdict(list)
    for item in interruptions:
        hour = _ensure_utc(item.timestamp).hour
        hour_int_counts[hour] += 1
        hour_int_severities[hour].append(min(max(item.severity, 0.0), 100.0))

    worst_hours = [
        HourInterruptionSummary(
            hour=hour,
            interruption_count=count,
            average_severity=round(
                sum(hour_int_severities[hour]) / len(hour_int_severities[hour]), 2
            ),
        )
        for hour, count in hour_int_counts.items()
    ]
    worst_hours.sort(key=lambda item: (-item.interruption_count, -item.average_severity, item.hour))
    top_worst_hours = worst_hours[:3]

    # Dominant interruption source
    dominant_source: str | None = None
    total_int = len(interruptions)
    if total_int > 0:
        dominant_source = max(breakdown.items(), key=lambda pair: (pair[1], pair[0]))[0]
        if breakdown[dominant_source] == 0:
            dominant_source = None

    recommendations: list[RecommendationItem] = []

    if top_best_hours:
        peak = top_best_hours[0]
        recommendations.append(
            RecommendationItem(
                category="schedule",
                priority="high",
                title=f"Protect your peak focus window around {peak.hour:02d}:00",
                description=(
                    f"Your highest average focus score ({peak.average_focus_score:.1f}/100) "
                    f"occurs around {peak.hour:02d}:00-{(peak.hour + 1) % 24:02d}:00. "
                    "Schedule deep work tasks in this slot."
                ),
                metric_hint=f"avg_score={peak.average_focus_score:.1f}",
            )
        )

    if top_worst_hours:
        worst = top_worst_hours[0]
        recommendations.append(
            RecommendationItem(
                category="schedule",
                priority="medium",
                title=f"Avoid high-interruption window around {worst.hour:02d}:00",
                description=(
                    f"Interruptions peak around {worst.hour:02d}:00 "
                    f"({worst.interruption_count} events, avg severity "
                    f"{worst.average_severity:.1f}). "
                    "Use this period for lighter tasks or enable FOCUS LED mode proactively."
                ),
                metric_hint=f"interruptions={worst.interruption_count}",
            )
        )

    if dominant_source is not None and total_int > 0:
        share_pct = round((breakdown[dominant_source] / total_int) * 100.0, 1)
        source_advice = {
            InterruptionType.KNOCK.value: (
                "Reduce door-knock interruptions",
                (
                    f"Door knocks account for {share_pct}% of interruptions. "
                    "Ensure the red FOCUS LED indicator is clearly visible outside the room "
                    "before starting deep-work blocks."
                ),
            ),
            InterruptionType.NOISE.value: (
                "Mitigate ambient noise spikes",
                (
                    f"Ambient noise accounts for {share_pct}% of interruptions. "
                    "Consider noise-canceling headphones, soft background masking audio, "
                    "or shifting deep work to quieter hours."
                ),
            ),
            InterruptionType.LIGHT.value: (
                "Stabilize room lighting during focus sessions",
                (
                    f"Sudden light changes account for {share_pct}% of interruptions. "
                    "Check corridor/door light leaks and maintain consistent desk illumination."
                ),
            ),
        }
        title, desc = source_advice.get(
            dominant_source,
            (
                f"Address frequent '{dominant_source}' interruptions",
                f"'{dominant_source}' accounts for {share_pct}% of all recorded interruptions.",
            ),
        )
        recommendations.append(
            RecommendationItem(
                category="environment",
                priority="high",
                title=title,
                description=desc,
                metric_hint=f"dominant_source={dominant_source} ({share_pct}%)",
            )
        )

    recovery = calculate_recovery_stats(sessions, grouped, now=ref_now)
    if recovery.avg_recovery_seconds >= 180.0 or recovery.unrecovered_interruptions > 0:
        recommendations.append(
            RecommendationItem(
                category="recovery",
                priority="medium",
                title="Shorten post-interruption recovery with structured resets",
                description=(
                    f"Average recovery time is {recovery.avg_recovery_seconds:.0f}s "
                    f"with {recovery.unrecovered_interruptions} unrecovered interruption(s). "
                    "Note your current step immediately when interrupted so you can resume faster."
                ),
                metric_hint=f"avg_recovery_sec={recovery.avg_recovery_seconds:.0f}",
            )
        )
    elif sessions and total_int == 0:
        recommendations.append(
            RecommendationItem(
                category="habit",
                priority="low",
                title="Maintain your interruption-free focus momentum",
                description=(
                    "Zero interruptions were recorded in this period. "
                    "Consider gradually extending target session length to build deeper blocks."
                ),
                metric_hint="interruptions=0",
            )
        )

    return RecommendationsResponse(
        best_focus_hours=top_best_hours,
        worst_interruption_hours=top_worst_hours,
        dominant_interruption_source=dominant_source,
        interruption_breakdown=breakdown,
        recommendations=recommendations,
    )


def _sanitize_csv_cell(value: str | None) -> str:
    """Escape leading formula characters to prevent spreadsheet formula injection."""
    if not value:
        return ""
    if value[0] in CSV_FORMULA_PREFIXES:
        return f"'{value}"
    return value


def export_analytics_csv(
    db: Session,
    days: int | None = None,
    now: datetime | None = None,
) -> str:
    """Export historical sessions and per-session interruption metrics as UTF-8 CSV."""
    ref_now = _ensure_utc(now) if now is not None else datetime.now(UTC)
    sessions, interruptions = _fetch_sessions_and_interruptions(db, days=days, now=ref_now)
    grouped = _group_interruptions_by_session(interruptions)

    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow(
        [
            "session_id",
            "started_at",
            "ended_at",
            "duration_minutes",
            "target_duration_minutes",
            "mode",
            "is_active",
            "focus_score",
            "interruption_count",
            "knock_count",
            "light_count",
            "noise_count",
            "avg_interruption_severity",
            "longest_uninterrupted_minutes",
            "notes",
        ]
    )

    for session in sessions:
        session_interruptions = grouped.get(session.id, [])
        duration_min = round(_session_duration_seconds(session, ref_now) / 60.0, 2)
        score = calculate_focus_score(session, session_interruptions, now=ref_now)
        longest_min = round(
            calculate_longest_uninterrupted_seconds(session, session_interruptions, now=ref_now)
            / 60.0,
            2,
        )

        knock_count = sum(
            1 for item in session_interruptions if item.type == InterruptionType.KNOCK.value
        )
        light_count = sum(
            1 for item in session_interruptions if item.type == InterruptionType.LIGHT.value
        )
        noise_count = sum(
            1 for item in session_interruptions if item.type == InterruptionType.NOISE.value
        )
        avg_sev = (
            round(
                sum(min(max(item.severity, 0.0), 100.0) for item in session_interruptions)
                / len(session_interruptions),
                2,
            )
            if session_interruptions
            else 0.0
        )

        writer.writerow(
            [
                session.id,
                _ensure_utc(session.started_at).isoformat(),
                _ensure_utc(session.ended_at).isoformat() if session.ended_at is not None else "",
                f"{duration_min:.2f}",
                session.target_duration_minutes,
                _sanitize_csv_cell(session.mode),
                str(session.is_active).lower(),
                f"{score:.2f}",
                max(len(session_interruptions), max(0, session.interruption_count)),
                knock_count,
                light_count,
                noise_count,
                f"{avg_sev:.2f}",
                f"{longest_min:.2f}",
                _sanitize_csv_cell(session.notes),
            ]
        )

    return buffer.getvalue()


class AnalyticsService:
    """Facade class grouping all focus analytics operations for a DB session."""

    def __init__(self, db: Session, now: datetime | None = None) -> None:
        self._db = db
        self._now = now

    def summary(self, days: int | None = None) -> AnalyticsSummaryResponse:
        return get_analytics_summary(self._db, days=days, now=self._now)

    def heatmap(self, days: int = 30) -> HeatmapResponse:
        return build_interruption_heatmap(self._db, days=days, now=self._now)

    def trends(
        self,
        period: Literal["daily", "weekly"] = "daily",
        days: int = 14,
    ) -> TrendsResponse:
        return get_analytics_trends(self._db, period=period, days=days, now=self._now)

    def recommendations(self, days: int = 30) -> RecommendationsResponse:
        return generate_recommendations(self._db, days=days, now=self._now)

    def export_csv(self, days: int | None = None) -> str:
        return export_analytics_csv(self._db, days=days, now=self._now)
