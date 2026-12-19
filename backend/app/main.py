"""FastAPI application entry point and factory."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy.orm import Session, sessionmaker

from app.api.routes import api_router, simulator
from app.core.config import Settings, get_settings
from app.core.security import configure_cors, configure_rate_limiting
from app.db.database import SessionLocal, init_db
from app.hardware import (
    HardwareBridgeBase,
    IoTSimulatorBridge,
    TelemetryProcessor,
    create_hardware_bridge,
)
from app.models import RoomMode, RoomState
from app.ws.manager import ws_manager


def create_app(
    settings_override: Settings | None = None,
    session_factory: sessionmaker[Session] | None = None,
    hardware_bridge_override: HardwareBridgeBase | None = None,
) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = settings_override or get_settings()
    active_session_factory = session_factory or SessionLocal
    hardware_bridge = hardware_bridge_override or create_hardware_bridge(settings)

    initial_ldr = (
        hardware_bridge.current_ldr if isinstance(hardware_bridge, IoTSimulatorBridge) else None
    )
    telemetry_processor = TelemetryProcessor(
        session_factory=active_session_factory,
        connection_manager=ws_manager,
        source=hardware_bridge.mode,
        initial_ldr=initial_ldr,
    )
    hardware_bridge.set_packet_handler(telemetry_processor.handle_packet)

    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        if session_factory is None:
            init_db()

        with active_session_factory() as db:
            room_state = db.get(RoomState, 1)
            if room_state is not None:
                await hardware_bridge.send_mode(RoomMode(room_state.status))

        await hardware_bridge.start()
        try:
            yield
        finally:
            await hardware_bridge.stop()

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        lifespan=lifespan,
    )

    application.state.hardware_bridge = hardware_bridge
    application.state.telemetry_processor = telemetry_processor

    if settings_override is not None:
        application.dependency_overrides[get_settings] = lambda: settings_override

    configure_rate_limiting(application, settings)
    configure_cors(application, settings)
    application.include_router(api_router)

    if settings.hardware_mode == "simulator":
        application.include_router(simulator.router, prefix="/api/v1", tags=["Simulator"])

    return application


app = create_app()
