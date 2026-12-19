"""Health check endpoint."""

from datetime import UTC, datetime

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas import HealthResponse
from app.ws.manager import ws_manager

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def get_health(
    settings: Settings = Depends(get_settings),  # noqa: B008
) -> HealthResponse:
    """Return service health and runtime metadata."""
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        hardware_mode=settings.hardware_mode,
        active_ws_connections=ws_manager.connection_count,
        timestamp=datetime.now(UTC),
    )
