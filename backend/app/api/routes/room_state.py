"""Room state management endpoints (FOCUS / AVAILABLE)."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from app.core.security import verify_api_key
from app.db.database import get_db
from app.hardware.base import HardwareBridgeBase
from app.models import FocusSession, LedColor, RoomMode, RoomState
from app.schemas import RoomStateResponse, RoomStateUpdate
from app.ws.manager import ws_manager

router = APIRouter(dependencies=[Depends(verify_api_key)])


def _get_or_create_room_state(db: Session) -> RoomState:
    state = db.get(RoomState, 1)
    if state is None:
        state = RoomState(
            id=1,
            status=RoomMode.AVAILABLE.value,
            led_color=LedColor.GREEN.value,
            active_session_id=None,
            updated_at=datetime.now(UTC),
        )
        db.add(state)
        db.commit()
        db.refresh(state)
    return state


@router.get("/room/state", response_model=RoomStateResponse)
def get_room_state(db: Session = Depends(get_db)) -> RoomState:  # noqa: B008
    """Return current room focus/availability state."""
    return _get_or_create_room_state(db)


@router.put("/room/state", response_model=RoomStateResponse)
async def update_room_state(
    payload: RoomStateUpdate,
    request: Request,
    db: Session = Depends(get_db),  # noqa: B008
) -> RoomState:
    """Update room state, sync LED color and hardware mode, and broadcast via WebSocket."""
    state = _get_or_create_room_state(db)

    if payload.active_session_id is not None:
        session_obj = db.get(FocusSession, payload.active_session_id)
        if session_obj is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"FocusSession {payload.active_session_id} not found.",
            )

    default_led = LedColor.RED if payload.status == RoomMode.FOCUS else LedColor.GREEN
    state.status = payload.status.value
    state.led_color = (payload.led_color or default_led).value

    if "active_session_id" in payload.model_fields_set:
        state.active_session_id = payload.active_session_id
    elif payload.status == RoomMode.AVAILABLE:
        state.active_session_id = None

    state.updated_at = datetime.now(UTC)
    db.commit()
    db.refresh(state)

    hardware_bridge: HardwareBridgeBase | None = getattr(
        request.app.state, "hardware_bridge", None
    )
    if hardware_bridge is not None:
        await hardware_bridge.send_mode(RoomMode(state.status))

    serialized = RoomStateResponse.model_validate(state).model_dump(mode="json")
    await ws_manager.broadcast("room_state_updated", serialized)
    return state
