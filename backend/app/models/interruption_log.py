"""InterruptionLog ORM model."""

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.database import Base

if TYPE_CHECKING:
    from app.models.focus_session import FocusSession


def _utc_now() -> datetime:
    return datetime.now(UTC)


class InterruptionLog(Base):
    """Represents a detected environmental or physical interruption event."""

    __tablename__ = "interruption_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("focus_sessions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    type: Mapped[str] = mapped_column(String(16), nullable=False, index=True)
    severity: Mapped[float] = mapped_column(Float, nullable=False)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        nullable=False,
        index=True,
    )
    source: Mapped[str] = mapped_column(String(32), default="sensor", nullable=False)
    details: Mapped[str | None] = mapped_column(String(255), nullable=True)

    session: Mapped["FocusSession | None"] = relationship(
        "FocusSession",
        back_populates="interruptions",
    )
