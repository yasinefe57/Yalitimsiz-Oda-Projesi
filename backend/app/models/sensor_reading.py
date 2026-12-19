"""SensorReading ORM model."""

from datetime import UTC, datetime

from sqlalchemy import Boolean, DateTime, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


def _utc_now() -> datetime:
    return datetime.now(UTC)


class SensorReading(Base):
    """Represents a timestamped telemetry sample from room sensors."""

    __tablename__ = "sensor_readings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    noise_level: Mapped[float] = mapped_column(Float, nullable=False)
    knock_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    ldr_value: Mapped[int] = mapped_column(Integer, nullable=False)
    led_status: Mapped[str] = mapped_column(String(16), nullable=False)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=_utc_now,
        nullable=False,
        index=True,
    )
