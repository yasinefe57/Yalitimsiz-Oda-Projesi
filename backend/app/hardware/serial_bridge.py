"""PySerial hardware bridge for USB and HC-05 Bluetooth Arduino COM ports."""

import asyncio
import contextlib
import logging
from collections.abc import Callable
from typing import Any, Literal

import serial

from app.hardware.base import HardwareBridgeBase
from app.hardware.protocol import parse_sensor_packet, serialize_mode_command
from app.models.enums import RoomMode

logger = logging.getLogger(__name__)

SerialFactory = Callable[..., Any]


class SerialHardwareBridge(HardwareBridgeBase):
    """Bidirectional NDJSON serial bridge with automatic reconnect and safe parsing."""

    def __init__(
        self,
        port: str,
        baudrate: int = 9600,
        timeout: float = 1.0,
        reconnect_initial_sec: float = 1.0,
        reconnect_max_sec: float = 15.0,
        serial_factory: SerialFactory | None = None,
    ) -> None:
        super().__init__()
        self._port = port
        self._baudrate = baudrate
        self._timeout = timeout
        self._reconnect_initial_sec = reconnect_initial_sec
        self._reconnect_max_sec = reconnect_max_sec
        self._serial_factory: SerialFactory = serial_factory or serial.Serial

        self._serial_conn: Any | None = None
        self._task: asyncio.Task[None] | None = None
        self._stop_event = asyncio.Event()
        self._write_lock = asyncio.Lock()

        self._connected = False
        self._pending_mode_sync = False
        self._parse_errors = 0
        self._reconnect_attempts = 0
        self._packets_received = 0

    @property
    def mode(self) -> Literal["simulator", "serial"]:
        return "serial"

    @property
    def is_connected(self) -> bool:
        return self._connected

    @property
    def is_running(self) -> bool:
        return self._task is not None and not self._task.done()

    @property
    def parse_errors(self) -> int:
        return self._parse_errors

    @property
    def reconnect_attempts(self) -> int:
        return self._reconnect_attempts

    async def start(self) -> None:
        """Start the background serial reader and auto-reconnect loop."""
        if self.is_running:
            return
        self._stop_event.clear()
        self._task = asyncio.create_task(self._run_loop(), name="serial-hardware-bridge")

    async def stop(self) -> None:
        """Stop the background loop and safely close the serial port."""
        self._stop_event.set()
        if self._task is not None:
            self._task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await self._task
            self._task = None
        await self._close_port()

    async def send_mode(self, mode: RoomMode) -> bool:
        """Send a SET_MODE JSON command to Arduino; fail safely if disconnected."""
        self._led_mode = mode
        payload = serialize_mode_command(mode)

        async with self._write_lock:
            conn = self._serial_conn
            if not self._connected or conn is None:
                self._pending_mode_sync = True
                return False

            try:
                await asyncio.to_thread(self._write_bytes_sync, conn, payload)
                self._pending_mode_sync = False
                return True
            except (serial.SerialException, OSError) as exc:
                self._last_error = f"Serial write failed on {self._port}: {exc}"
                logger.warning(self._last_error)
                self._pending_mode_sync = True
                await self._close_port()
                return False

    def _open_port_sync(self) -> Any:
        return self._serial_factory(
            port=self._port,
            baudrate=self._baudrate,
            timeout=self._timeout,
        )

    @staticmethod
    def _readline_sync(conn: Any) -> bytes:
        raw = conn.readline()
        if isinstance(raw, str):
            return raw.encode("utf-8")
        return bytes(raw) if raw else b""

    @staticmethod
    def _write_bytes_sync(conn: Any, data: bytes) -> None:
        conn.write(data)
        if hasattr(conn, "flush"):
            conn.flush()

    async def _close_port(self) -> None:
        conn = self._serial_conn
        self._serial_conn = None
        self._connected = False
        if conn is not None:
            with contextlib.suppress(Exception):
                await asyncio.to_thread(conn.close)

    async def _run_loop(self) -> None:
        backoff = self._reconnect_initial_sec

        while not self._stop_event.is_set():
            if not self._connected:
                try:
                    conn = await asyncio.to_thread(self._open_port_sync)
                    self._serial_conn = conn
                    self._connected = True
                    self._last_error = None
                    backoff = self._reconnect_initial_sec
                    logger.info(
                        "Connected to serial hardware on %s (%d baud).",
                        self._port,
                        self._baudrate,
                    )
                    if self._pending_mode_sync:
                        await self.send_mode(self._led_mode)
                except (serial.SerialException, OSError) as exc:
                    self._reconnect_attempts += 1
                    self._connected = False
                    self._last_error = f"Unable to open serial port {self._port}: {exc}"
                    logger.warning(
                        "%s (retry in %.1fs)",
                        self._last_error,
                        backoff,
                    )
                    await self._wait_or_stop(backoff)
                    backoff = min(backoff * 2.0, self._reconnect_max_sec)
                    continue

            conn = self._serial_conn
            if conn is None:
                self._connected = False
                continue

            try:
                raw_bytes = await asyncio.to_thread(self._readline_sync, conn)
            except (serial.SerialException, OSError) as exc:
                self._last_error = f"Serial read error on {self._port}: {exc}"
                logger.warning(self._last_error)
                await self._close_port()
                await self._wait_or_stop(backoff)
                backoff = min(backoff * 2.0, self._reconnect_max_sec)
                continue

            if not raw_bytes:
                await asyncio.sleep(0)
                continue

            line = raw_bytes.decode("utf-8", errors="replace").strip()
            if not line:
                continue

            packet = parse_sensor_packet(line)
            if packet is None:
                self._parse_errors += 1
                self._last_error = f"Ignored malformed serial packet: {line[:80]}"
                logger.debug(self._last_error)
                continue

            self._packets_received += 1
            self._last_error = None
            try:
                await self._dispatch_packet(packet)
            except Exception as exc:  # pragma: no cover - defensive guard
                self._last_error = f"Telemetry handler error: {exc}"
                logger.exception("Error processing serial telemetry packet")

    async def _wait_or_stop(self, seconds: float) -> None:
        with contextlib.suppress(asyncio.TimeoutError):
            await asyncio.wait_for(self._stop_event.wait(), timeout=seconds)

    def get_status(self) -> dict[str, Any]:
        status = super().get_status()
        status.update(
            {
                "port": self._port,
                "baudrate": self._baudrate,
                "parse_errors": self._parse_errors,
                "reconnect_attempts": self._reconnect_attempts,
                "packets_received": self._packets_received,
            }
        )
        return status
