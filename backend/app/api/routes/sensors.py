"""Sensor telemetry endpoints."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import verify_api_key
from app.db.database import get_db
from app.models import SensorReading
from app.schemas import SensorReadingCreate, SensorReadingResponse
from app.ws.manager import ws_manager

router = APIRouter(dependencies=[Depends(verify_api_key)])


@router.get("/sensors/latest", response_model=SensorReadingResponse | None)
def get_latest_sensor_reading(
    db: Session = Depends(get_db),  # noqa: B008
) -> SensorReading | None:
    """Return the most recent sensor reading, or null if none recorded yet."""
    stmt = select(SensorReading).order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
    return db.scalars(stmt.limit(1)).first()


@router.post(
    "/sensors",
    response_model=SensorReadingResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_sensor_reading(
    payload: SensorReadingCreate,
    db: Session = Depends(get_db),  # noqa: B008
) -> SensorReading:
    """Persist a sensor reading and broadcast it over the live WebSocket stream."""
    reading = SensorReading(
        noise_level=payload.noise_level,
        knock_detected=payload.knock_detected,
        ldr_value=payload.ldr_value,
        led_status=payload.led_status.value,
        timestamp=payload.timestamp or datetime.now(UTC),
    )
    db.add(reading)
    db.commit()
    db.refresh(reading)

    serialized = SensorReadingResponse.model_validate(reading).model_dump(mode="json")
    await ws_manager.broadcast("sensor_reading", serialized)
    return reading
