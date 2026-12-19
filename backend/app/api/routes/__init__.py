"""API route modules."""

from fastapi import APIRouter

from app.api.routes import (
    analytics,
    health,
    interruptions,
    room_state,
    sensors,
    sessions,
    simulator,
    ws,
)

api_router = APIRouter()
api_router.include_router(health.router, prefix="/api/v1", tags=["Health"])
api_router.include_router(room_state.router, prefix="/api/v1", tags=["Room State"])
api_router.include_router(sessions.router, prefix="/api/v1", tags=["Focus Sessions"])
api_router.include_router(interruptions.router, prefix="/api/v1", tags=["Interruptions"])
api_router.include_router(sensors.router, prefix="/api/v1", tags=["Sensors"])
api_router.include_router(analytics.router, prefix="/api/v1", tags=["Analytics"])
api_router.include_router(ws.router, tags=["WebSocket"])

__all__ = ["api_router", "simulator"]
