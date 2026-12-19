"""Built-in IoT hardware simulator for hardware-free development and demos."""

import asyncio
import contextlib
import logging
import math
import random
import time
from typing import Any, Literal

from app.hardware.base import HardwareBridgeBase
from app.hardware.protocol import ArduinoSensorPacket
from app.models.enums import RoomMode

logger = logging.getLogger(__name__)


class IoTSimulatorBridge(HardwareBridgeBase):
    """Simulates Arduino LDR, microphone noise, door knocks, and LED mode sync."""

    def __init__(
        self,
        interval_sec: float = 1.0,
        initial_ldr: int = 450,
        base_noise_db: float = 36.0,
        seed: int | None = None,
    ) -> None:
        super().__init__()
        self._interval_sec = interval_sec
        self._base_ldr = max(0, min(1023, initial_ldr))
        self._current_ldr = self._base_ldr
        self._base_noise_db = max(0.0, min(120.0, base_noise_db))
        self._current_noise_db = self._base_noise_db
        self._noise_spike_offset = 0.0

        self._rng = random.Random(seed)  # noqa: S311
        self._started_monotonic = time.monotonic()
        self._tick_count = 0
        self._packets_emitted = 0

        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()
        self._state_lock = asyncio.Lock()

    @property
    def mode(self) -> Literal["simulator", "serial"]:
        return "simulator"

    @property
    def is_connected(self) -> bool:
        return True

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    @property
    def interval_sec(self) -> float:
        return self._interval_sec

    @property
    def current_ldr(self) -> int:
        return self._current_ldr

    @property
    def current_noise_db(self) -> float:
        return self._current_noise_db

    def _timestamp_ms(self) -> int:
        return int((time.monotonic() - self._started_monotonic) * 1000)

    def _build_packet(
        self,
        *,
        knock: bool = False,
        noise_override: float | None = None,
    ) -> ArduinoSensorPacket:
        noise_val = self._current_noise_db if noise_override is None else noise_override
        return ArduinoSensorPacket(
            knock=knock,
            ldr=self._current_ldr,
            noise=round(noise_val, 2),
            led=self._led_mode,
            ts=self._timestamp_ms(),
        )

    async def start(self) -> None:
        """Start the background telemetry generation loop."""
        if self.is_running:
            return
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_loop(), name="iot-simulator-bridge")

    async def stop(self) -> None:
        """Stop the background telemetry generation loop."""
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task
            self._task = None

    async def send_mode(self, mode: RoomMode) -> bool:
        """Synchronize the simulated LED mode (FOCUS / AVAILABLE)."""
        async with self._state_lock:
            self._led_mode = mode
        return True

    async def emit_ambient_tick(self) -> ArduinoSensorPacket:
        """Advance ambient LDR/noise simulation by one step and dispatch the packet."""
        async with self._state_lock:
            self._tick_count += 1
            # Gentle sinusoidal daylight drift + subtle jitter around base LDR
            ldr_drift = int(round(12.0 * math.sin(self._tick_count / 12.0)))
            ldr_jitter = self._rng.randint(-6, 6)
            self._current_ldr = max(0, min(1023, self._base_ldr + ldr_drift + ldr_jitter))

            # Ambient noise fluctuates gently; any manual spike decays smoothly
            if self._noise_spike_offset > 0.5:
                self._noise_spike_offset *= 0.45
            else:
                self._noise_spike_offset = 0.0

            ambient_jitter = self._rng.uniform(-2.5, 2.5)
            raw_noise = self._base_noise_db + ambient_jitter + self._noise_spike_offset
            self._current_noise_db = max(0.0, min(150.0, round(raw_noise, 2)))

            packet = self._build_packet(knock=False)
            self._packets_emitted += 1

        await self._dispatch_packet(packet)
        return packet

    async def trigger_knock(self, intensity: float = 82.0) -> ArduinoSensorPacket:
        """Manually trigger a door knock / vibration event and immediately dispatch it."""
        clamped_intensity = max(0.0, min(150.0, round(intensity, 2)))
        async with self._state_lock:
            impulse_noise = max(self._current_noise_db, clamped_intensity)
            packet = self._build_packet(knock=True, noise_override=impulse_noise)
            self._packets_emitted += 1

        await self._dispatch_packet(packet)
        return packet

    async def set_light_level(self, ldr_value: int) -> ArduinoSensorPacket:
        """Set the simulated LDR light level (0-1023) and immediately emit a packet."""
        clamped_ldr = max(0, min(1023, int(ldr_value)))
        async with self._state_lock:
            self._base_ldr = clamped_ldr
            self._current_ldr = clamped_ldr
            packet = self._build_packet(knock=False)
            self._packets_emitted += 1

        await self._dispatch_packet(packet)
        return packet

    async def trigger_noise_spike(self, noise_level: float = 84.0) -> ArduinoSensorPacket:
        """Trigger a sudden ambient noise spike (0-150 dB) and immediately emit a packet."""
        clamped_noise = max(0.0, min(150.0, round(noise_level, 2)))
        async with self._state_lock:
            self._current_noise_db = clamped_noise
            self._noise_spike_offset = max(0.0, clamped_noise - self._base_noise_db)
            packet = self._build_packet(knock=False)
            self._packets_emitted += 1

        await self._dispatch_packet(packet)
        return packet

    async def _run_loop(self) -> None:
        while not self._stop_event.is_set():
            try:
                await self.emit_ambient_tick()
            except Exception as exc:  # pragma: no cover - defensive guard
                self._last_error = f"Simulator tick error: {exc}"
                logger.exception("Error during IoT simulator tick")

            with contextlib.suppress(asyncio.TimeoutError):
                await asyncio.wait_for(self._stop_event.wait(), timeout=self._interval_sec)

    def get_status(self) -> dict[str, Any]:
        status = super().get_status()
        status.update(
            {
                "interval_sec": self._interval_sec,
                "base_ldr": self._base_ldr,
                "current_ldr": self._current_ldr,
                "base_noise_db": self._base_noise_db,
                "current_noise_db": self._current_noise_db,
                "packets_emitted": self._packets_emitted,
            }
        )
        return status
