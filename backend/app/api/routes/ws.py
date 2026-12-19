"""WebSocket live stream endpoint (/ws/live)."""

import asyncio
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status

from app.core.config import Settings, get_settings
from app.core.security import verify_ws_token
from app.ws.manager import ws_manager

router = APIRouter()


@router.websocket("/ws/live")
async def websocket_live_stream(
    websocket: WebSocket,
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> None:
    """Authenticated real-time WebSocket stream with periodic heartbeat."""
    if not verify_ws_token(websocket, settings):
        await websocket.close(
            code=status.WS_1008_POLICY_VIOLATION,
            reason="Invalid or missing WebSocket token.",
        )
        return

    await ws_manager.connect(websocket)
    try:
        while True:
            try:
                raw_message = await asyncio.wait_for(
                    websocket.receive_text(),
                    timeout=settings.ws_heartbeat_interval_sec,
                )
            except TimeoutError:
                await ws_manager.send_heartbeat(websocket)
                continue

            if raw_message.strip().lower() == "ping":
                await ws_manager.send_personal(
                    websocket,
                    {
                        "type": "pong",
                        "timestamp": datetime.now(UTC).isoformat(),
                    },
                )
    except WebSocketDisconnect:
        await ws_manager.disconnect(websocket)
    except Exception:
        await ws_manager.disconnect(websocket)
