"""Real-time WebSocket connection manager with broadcast and heartbeat support."""

import asyncio
from datetime import UTC, datetime
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """Manages active WebSocket clients and broadcasts real-time events."""

    def __init__(self) -> None:
        self._connections: set[WebSocket] = set()
        self._lock = asyncio.Lock()

    @property
    def connection_count(self) -> int:
        """Return number of currently active WebSocket clients."""
        return len(self._connections)

    async def connect(self, websocket: WebSocket) -> None:
        """Accept a WebSocket connection, register it, and send a welcome event."""
        await websocket.accept()
        async with self._lock:
            self._connections.add(websocket)
        await self.send_personal(
            websocket,
            {
                "type": "connected",
                "data": {"message": "Connected to OdakGuard live stream."},
                "timestamp": datetime.now(UTC).isoformat(),
            },
        )

    async def disconnect(self, websocket: WebSocket) -> None:
        """Remove a WebSocket connection from the active pool."""
        async with self._lock:
            self._connections.discard(websocket)

    async def send_personal(self, websocket: WebSocket, payload: dict[str, Any]) -> None:
        """Send a JSON payload to a single WebSocket client."""
        await websocket.send_json(payload)

    async def send_heartbeat(self, websocket: WebSocket) -> None:
        """Send a heartbeat ping frame to keep the connection alive."""
        await websocket.send_json(
            {
                "type": "heartbeat",
                "timestamp": datetime.now(UTC).isoformat(),
            }
        )

    async def broadcast(self, event_type: str, data: dict[str, Any]) -> None:
        """Broadcast a structured event to all active clients, pruning dead sockets."""
        message = {
            "type": event_type,
            "data": data,
            "timestamp": datetime.now(UTC).isoformat(),
        }

        async with self._lock:
            targets = list(self._connections)

        disconnected: list[WebSocket] = []
        for connection in targets:
            try:
                await connection.send_json(message)
            except Exception:
                disconnected.append(connection)

        if disconnected:
            async with self._lock:
                for connection in disconnected:
                    self._connections.discard(connection)


ws_manager = ConnectionManager()
