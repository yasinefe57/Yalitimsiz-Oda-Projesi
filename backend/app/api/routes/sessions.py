"""FocusSession CRUD and lifecycle endpoints."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import verify_api_key
from app.db.database import get_db
from app.hardware.base import HardwareBridgeBase
from app.models import FocusSession, LedColor, RoomMode, RoomState
from app.schemas import (
    FocusSessionCreate,
    FocusSessionResponse,
    FocusSessionStop,
    FocusSessionUpdate,
    RoomStateResponse,
)
from app.ws.manager import ws_manager

router = APIRouter(dependencies=[Depends(verify_api_key)])


def _compute_baseline_score(interruption_count: int) -> float:
    return float(max(0.0, round(100.0 - interruption_count * 10.0, 2)))


def _sync_room_state(
    db: Session,
    room_mode: RoomMode,
    led_color: LedColor,
    active_session_id: int | None,
) -> RoomState:
    state = db.get(RoomState, 1)
    if state is None:
        state = RoomState(
            id=1,
            status=room_mode.value,
            led_color=led_color.value,
            active_session_id=active_session_id,
            updated_at=datetime.now(UTC),
        )
        db.add(state)
    else:
        state.status = room_mode.value
        state.led_color = led_color.value
        state.active_session_id = active_session_id
        state.updated_at = datetime.now(UTC)
    return state


async def _sync_hardware_mode(request: Request, mode: RoomMode) -> None:
    hardware_bridge: HardwareBridgeBase | None = getattr(
        request.app.state, "hardware_bridge", None
    )
    if hardware_bridge is not None:
        await hardware_bridge.send_mode(mode)


@router.post("/sessions", response_model=FocusSessionResponse, status_code=status.HTTP_201_CREATED)
async def create_session(
    payload: FocusSessionCreate,
    request: Request,
    db: Session = Depends(get_db),  # noqa: B008
) -> FocusSession:
    """Start a new focus session and switch room state to FOCUS."""
    now = datetime.now(UTC)

    active_sessions = db.scalars(
        select(FocusSession).where(FocusSession.is_active.is_(True))
    ).all()
    for prev in active_sessions:
        prev.is_active = False
        prev.ended_at = now
        if prev.focus_score is None:
            prev.focus_score = _compute_baseline_score(prev.interruption_count)

    session_obj = FocusSession(
        started_at=now,
        target_duration_minutes=payload.target_duration_minutes,
        mode=payload.mode,
        notes=payload.notes,
        is_active=True,
        interruption_count=0,
    )
    db.add(session_obj)
    db.flush()

    room_state = _sync_room_state(db, RoomMode.FOCUS, LedColor.RED, session_obj.id)
    db.commit()
    db.refresh(session_obj)
    db.refresh(room_state)

    await _sync_hardware_mode(request, RoomMode.FOCUS)
    await ws_manager.broadcast(
        "session_started",
        FocusSessionResponse.model_validate(session_obj).model_dump(mode="json"),
    )
    await ws_manager.broadcast(
        "room_state_updated",
        RoomStateResponse.model_validate(room_state).model_dump(mode="json"),
    )
    return session_obj


@router.get("/sessions", response_model=list[FocusSessionResponse])
def list_sessions(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    active_only: bool = Query(default=False),
    db: Session = Depends(get_db),  # noqa: B008
) -> list[FocusSession]:
    """List focus sessions ordered from newest to oldest."""
    stmt = select(FocusSession).order_by(FocusSession.started_at.desc(), FocusSession.id.desc())
    if active_only:
        stmt = stmt.where(FocusSession.is_active.is_(True))
    stmt = stmt.offset(offset).limit(limit)
    return list(db.scalars(stmt).all())


@router.get("/sessions/{session_id}", response_model=FocusSessionResponse)
def get_session(
    session_id: int,
    db: Session = Depends(get_db),  # noqa: B008
) -> FocusSession:
    """Retrieve a single focus session by ID."""
    session_obj = db.get(FocusSession, session_id)
    if session_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FocusSession {session_id} not found.",
        )
    return session_obj


@router.patch("/sessions/{session_id}", response_model=FocusSessionResponse)
def update_session(
    session_id: int,
    payload: FocusSessionUpdate,
    db: Session = Depends(get_db),  # noqa: B008
) -> FocusSession:
    """Partially update an existing focus session."""
    session_obj = db.get(FocusSession, session_id)
    if session_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FocusSession {session_id} not found.",
        )

    for field_name in payload.model_fields_set:
        setattr(session_obj, field_name, getattr(payload, field_name))

    db.commit()
    db.refresh(session_obj)
    return session_obj


@router.post("/sessions/{session_id}/stop", response_model=FocusSessionResponse)
async def stop_session(
    session_id: int,
    request: Request,
    payload: FocusSessionStop | None = None,
    db: Session = Depends(get_db),  # noqa: B008
) -> FocusSession:
    """Stop an active focus session and revert room state to AVAILABLE if active."""
    session_obj = db.get(FocusSession, session_id)
    if session_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FocusSession {session_id} not found.",
        )

    if session_obj.is_active:
        session_obj.is_active = False
        session_obj.ended_at = datetime.now(UTC)

    if payload and payload.focus_score is not None:
        session_obj.focus_score = payload.focus_score
    elif session_obj.focus_score is None:
        session_obj.focus_score = _compute_baseline_score(session_obj.interruption_count)

    if payload and payload.notes is not None:
        session_obj.notes = payload.notes

    room_state = db.get(RoomState, 1)
    room_state_changed = False
    if room_state is not None and room_state.active_session_id == session_obj.id:
        room_state = _sync_room_state(db, RoomMode.AVAILABLE, LedColor.GREEN, None)
        room_state_changed = True

    db.commit()
    db.refresh(session_obj)

    await ws_manager.broadcast(
        "session_stopped",
        FocusSessionResponse.model_validate(session_obj).model_dump(mode="json"),
    )
    if room_state_changed and room_state is not None:
        db.refresh(room_state)
        await _sync_hardware_mode(request, RoomMode.AVAILABLE)
        await ws_manager.broadcast(
            "room_state_updated",
            RoomStateResponse.model_validate(room_state).model_dump(mode="json"),
        )

    return session_obj


@router.delete("/sessions/{session_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_session(
    session_id: int,
    request: Request,
    db: Session = Depends(get_db),  # noqa: B008
) -> Response:
    """Delete a focus session by ID."""
    session_obj = db.get(FocusSession, session_id)
    if session_obj is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"FocusSession {session_id} not found.",
        )

    room_state = db.get(RoomState, 1)
    room_state_changed = False
    if room_state is not None and room_state.active_session_id == session_obj.id:
        room_state = _sync_room_state(db, RoomMode.AVAILABLE, LedColor.GREEN, None)
        room_state_changed = True

    db.delete(session_obj)
    db.commit()

    if room_state_changed and room_state is not None:
        db.refresh(room_state)
        await _sync_hardware_mode(request, RoomMode.AVAILABLE)
        await ws_manager.broadcast(
            "room_state_updated",
            RoomStateResponse.model_validate(room_state).model_dump(mode="json"),
        )

    return Response(status_code=status.HTTP_204_NO_CONTENT)
