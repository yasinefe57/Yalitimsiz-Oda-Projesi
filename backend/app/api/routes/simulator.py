"""IoT simulator control endpoints (active only when HARDWARE_MODE=simulator)."""

from fastapi import APIRouter, Depends, HTTPException, Request, status

from app.core.security import verify_api_key
from app.hardware.simulator import IoTSimulatorBridge
from app.schemas.simulator import (
    SimulatorActionResponse,
    SimulatorKnockRequest,
    SimulatorLightRequest,
    SimulatorNoiseRequest,
    SimulatorStatusResponse,
)

router = APIRouter(dependencies=[Depends(verify_api_key)])


def _get_simulator_bridge(request: Request) -> IoTSimulatorBridge:
    bridge = getattr(request.app.state, "hardware_bridge", None)
    if not isinstance(bridge, IoTSimulatorBridge):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Simulator endpoints are only active when HARDWARE_MODE=simulator.",
        )
    return bridge


@router.get("/simulator/status", response_model=SimulatorStatusResponse)
def get_simulator_status(
    simulator: IoTSimulatorBridge = Depends(_get_simulator_bridge),  # noqa: B008
) -> SimulatorStatusResponse:
    """Return current IoT simulator state and latest emitted telemetry."""
    return SimulatorStatusResponse.model_validate(simulator.get_status())


@router.post("/simulator/knock", response_model=SimulatorActionResponse)
async def trigger_simulator_knock(
    payload: SimulatorKnockRequest | None = None,
    simulator: IoTSimulatorBridge = Depends(_get_simulator_bridge),  # noqa: B008
) -> SimulatorActionResponse:
    """Trigger a simulated door knock / vibration event."""
    intensity = payload.intensity if payload is not None else 82.0
    packet = await simulator.trigger_knock(intensity=intensity)
    return SimulatorActionResponse(action="knock", packet=packet)


@router.post("/simulator/light", response_model=SimulatorActionResponse)
async def set_simulator_light(
    payload: SimulatorLightRequest,
    simulator: IoTSimulatorBridge = Depends(_get_simulator_bridge),  # noqa: B008
) -> SimulatorActionResponse:
    """Set the simulated LDR light level (0-1023) and emit a telemetry packet."""
    packet = await simulator.set_light_level(ldr_value=payload.ldr_value)
    return SimulatorActionResponse(action="light", packet=packet)


@router.post("/simulator/noise", response_model=SimulatorActionResponse)
async def trigger_simulator_noise(
    payload: SimulatorNoiseRequest | None = None,
    simulator: IoTSimulatorBridge = Depends(_get_simulator_bridge),  # noqa: B008
) -> SimulatorActionResponse:
    """Trigger a simulated ambient noise spike (0-150 dB)."""
    noise_level = payload.noise_level if payload is not None else 84.0
    packet = await simulator.trigger_noise_spike(noise_level=noise_level)
    return SimulatorActionResponse(action="noise", packet=packet)
