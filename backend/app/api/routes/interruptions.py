"""InterruptionLog endpoints (GET / POST)."""

from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import verify_api_key
from app.db.database import get_db
from app.models import FocusSession, InterruptionLog, InterruptionType, RoomState
from app.schemas import InterruptionCreate, InterruptionResponse
from app.ws.manager import ws_manager

router = APIRouter(dependencies=[Depends(verify_api_key)])


@router.get("/interruptions", response_model=list[InterruptionResponse])
def list_interruptions(
    session_id: Annotated[int | None, Query(ge=1)] = None,
    interruption_type: Annotated[InterruptionType | None, Query(alias="type")] = None,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    offset: Annotated[int, Query(ge=0)] = 0,
    db: Session = Depends(get_db),  # noqa: B008
) -> list[InterruptionLog]:
    """List recorded interruption logs ordered from newest to oldest."""
    stmt = select(InterruptionLog).order_by(
        InterruptionLog.timestamp.desc(), InterruptionLog.id.desc()
    )
    if session_id is not None:
        stmt = stmt.where(InterruptionLog.session_id == session_id)
    if interruption_type is not None:
        stmt = stmt.where(InterruptionLog.type == interruption_type.value)
    stmt = stmt.offset(offset).limit(limit)
    return list(db.scalars(stmt).all())


@router.post(
    "/interruptions",
    response_model=InterruptionResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_interruption(
    payload: InterruptionCreate,
    db: Session = Depends(get_db),  # noqa: B008
) -> InterruptionLog:
    """Record an interruption event, increment active session counter, and broadcast."""
    resolved_session_id = payload.session_id
    target_session: FocusSession | None = None

    if resolved_session_id is not None:
        target_session = db.get(FocusSession, resolved_session_id)
        if target_session is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"FocusSession {resolved_session_id} not found.",
            )
    else:
        room_state = db.get(RoomState, 1)
        if room_state is not None and room_state.active_session_id is not None:
            resolved_session_id = room_state.active_session_id
            target_session = db.get(FocusSession, resolved_session_id)

    log_entry = InterruptionLog(
        session_id=resolved_session_id,
        type=payload.type.value,
        severity=payload.severity,
        timestamp=payload.timestamp or datetime.now(UTC),
        source=payload.source,
        details=payload.details,
    )
    db.add(log_entry)

    if target_session is not None:
        target_session.interruption_count += 1

    db.commit()
    db.refresh(log_entry)

    serialized = InterruptionResponse.model_validate(log_entry).model_dump(mode="json")
    await ws_manager.broadcast("interruption_detected", serialized)
    return log_entry
