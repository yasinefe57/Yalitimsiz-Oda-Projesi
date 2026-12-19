"""Abstract hardware bridge interface shared by serial and simulator implementations."""

from abc import ABC, abstractmethod
from collections.abc import Awaitable, Callable
from typing import Any, Literal

from app.hardware.protocol import ArduinoSensorPacket
from app.models.enums import RoomMode

PacketHandler = Callable[[ArduinoSensorPacket], Awaitable[None]]


class HardwareBridgeBase(ABC):
    """Abstract base class for OdakGuard IoT hardware bridges."""

    def __init__(self) -> None:
        self._packet_handler: PacketHandler | None = None
        self._led_mode: RoomMode = RoomMode.AVAILABLE
        self._last_packet: ArduinoSensorPacket | None = None
        self._last_error: str | None = None

    @property
    @abstractmethod
    def mode(self) -> Literal["simulator", "serial"]:
        """Return the hardware bridge mode identifier."""

    @property
    @abstractmethod
    def is_connected(self) -> bool:
        """Return whether the underlying hardware/simulator channel is active."""

    @property
    @abstractmethod
    def is_running(self) -> bool:
        """Return whether the background acquisition loop is currently running."""

    @property
    def current_led_mode(self) -> RoomMode:
        """Return the last synchronized LED mode."""
        return self._led_mode

    @property
    def last_packet(self) -> ArduinoSensorPacket | None:
        """Return the most recently received or emitted telemetry packet."""
        return self._last_packet

    @property
    def last_error(self) -> str | None:
        """Return the latest non-fatal bridge error message, if any."""
        return self._last_error

    def set_packet_handler(self, handler: PacketHandler | None) -> None:
        """Register an async callback invoked whenever a telemetry packet arrives."""
        self._packet_handler = handler

    async def _dispatch_packet(self, packet: ArduinoSensorPacket) -> None:
        """Store the latest packet and forward it to the registered handler."""
        self._last_packet = packet
        if self._packet_handler is not None:
            await self._packet_handler(packet)

    @abstractmethod
    async def start(self) -> None:
        """Start background telemetry acquisition."""

    @abstractmethod
    async def stop(self) -> None:
        """Stop background telemetry acquisition and release resources."""

    @abstractmethod
    async def send_mode(self, mode: RoomMode) -> bool:
        """Synchronize the room focus/availability LED mode with the device."""

    def get_status(self) -> dict[str, Any]:
        """Return a serializable snapshot of the bridge's operational state."""
        return {
            "mode": self.mode,
            "is_running": self.is_running,
            "is_connected": self.is_connected,
            "led_mode": self.current_led_mode.value,
            "last_packet": (
                self._last_packet.model_dump(mode="json") if self._last_packet else None
            ),
            "last_error": self._last_error,
        }
