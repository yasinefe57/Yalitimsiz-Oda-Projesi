"""FocusSession ORM model."""

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base

if TYPE_CHECKING:
    from app.models.interruption_log import InterruptionLog


def _utc_now() -> datetime:
    return datetime.now(UTC)


class FocusSession(Base):
    """Represents a user's focus work session."""

    __tablename__ = "focus_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        nullable=False,
        index=True,
    )
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    target_duration_minutes: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    mode: Mapped[str] = mapped_column(String(32), default="focus", nullable=False)
    focus_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    interruption_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    interruptions: Mapped[list["InterruptionLog"]] = relationship(
        "InterruptionLog",
        back_populates="session",
        passive_deletes=True,
    )
