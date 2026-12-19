"""IoT hardware bridge package (protocol, serial bridge, simulator, telemetry)."""

from app.hardware.base import HardwareBridgeBase, PacketHandler
from app.hardware.factory import create_hardware_bridge
from app.hardware.protocol import (
    ArduinoSensorPacket,
    BackendModeCommand,
    parse_sensor_packet,
    serialize_mode_command,
)
from app.hardware.serial_bridge import SerialHardwareBridge
from app.hardware.simulator import IoTSimulatorBridge
from app.hardware.telemetry import TelemetryProcessor

__all__ = [
    "ArduinoSensorPacket",
    "BackendModeCommand",
    "HardwareBridgeBase",
    "IoTSimulatorBridge",
    "PacketHandler",
    "SerialHardwareBridge",
    "TelemetryProcessor",
    "create_hardware_bridge",
    "parse_sensor_packet",
    "serialize_mode_command",
]
