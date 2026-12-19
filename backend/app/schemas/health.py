"""Health check response schema."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class HealthResponse(BaseModel):
    """System health status payload."""

    model_config = ConfigDict(extra="forbid")

    status: str
    app_name: str
    version: str
    environment: str
    hardware_mode: str
    active_ws_connections: int
    timestamp: datetime
