"""Hardware bridge factory selecting simulator or serial bridge from Settings."""

from app.core.config import Settings
from app.hardware.base import HardwareBridgeBase
from app.hardware.serial_bridge import SerialHardwareBridge
from app.hardware.simulator import IoTSimulatorBridge


def create_hardware_bridge(settings: Settings) -> HardwareBridgeBase:
    """Instantiate the configured hardware bridge based on HARDWARE_MODE."""
    if settings.hardware_mode == "serial":
        return SerialHardwareBridge(
            port=settings.serial_port,
            baudrate=settings.serial_baudrate,
        )
    return IoTSimulatorBridge(interval_sec=settings.simulator_interval_sec)
