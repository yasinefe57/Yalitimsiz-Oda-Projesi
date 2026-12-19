"""RoomState ORM model."""

from datetime import UTC, datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base
from app.models.enums import LedColor, RoomMode


def _utc_now() -> datetime:
    return datetime.now(UTC)


class RoomState(Base):
    """Singleton table representing the current focus/availability state of the room."""

    __tablename__ = "room_state"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    status: Mapped[str] = mapped_column(
        String(16),
        default=RoomMode.AVAILABLE.value,
        nullable=False,
    )
    led_color: Mapped[str] = mapped_column(
        String(16),
        default=LedColor.GREEN.value,
        nullable=False,
    )
    active_session_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("focus_sessions.id", ondelete="SET NULL"),
        nullable=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        onupdate=_utc_now,
        nullable=False,
    )
