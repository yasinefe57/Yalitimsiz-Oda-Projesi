"""Telemetry ingestion pipeline: persists sensor packets, detects interruptions, broadcasts WS."""

from datetime import UTC, datetime

from sqlalchemy.orm import Session, sessionmaker

from app.hardware.protocol import ArduinoSensorPacket
from app.models import FocusSession, InterruptionLog, InterruptionType, RoomState, SensorReading
from app.schemas import InterruptionResponse, SensorReadingResponse
from app.ws.manager import ConnectionManager, ws_manager


class TelemetryProcessor:
    """Processes incoming Arduino/Simulator telemetry packets into DB records and WS events."""

    def __init__(
        self,
        session_factory: sessionmaker[Session],
        connection_manager: ConnectionManager = ws_manager,
        source: str = "sensor",
        noise_threshold_db: float = 65.0,
        light_delta_threshold: int = 200,
        initial_ldr: int | None = None,
    ) -> None:
        self._session_factory = session_factory
        self._ws_manager = connection_manager
        self._source = source
        self._noise_threshold_db = noise_threshold_db
        self._light_delta_threshold = light_delta_threshold
        self._last_ldr: int | None = initial_ldr
        self._last_noise: float | None = None

    async def handle_packet(self, packet: ArduinoSensorPacket) -> None:
        """Persist a sensor reading, record any detected interruptions, and broadcast via WS."""
        now = datetime.now(UTC)
        detected_events = self._detect_interruptions(packet)

        with self._session_factory() as db:
            reading = SensorReading(
                noise_level=packet.noise,
                knock_detected=packet.knock,
                ldr_value=packet.ldr,
                led_status=packet.led.value,
                timestamp=now,
            )
            db.add(reading)

            created_interruptions: list[InterruptionLog] = []
            if detected_events:
                room_state = db.get(RoomState, 1)
                active_session_id = (
                    room_state.active_session_id if room_state is not None else None
                )
                active_session = (
                    db.get(FocusSession, active_session_id)
                    if active_session_id is not None
                    else None
                )

                for event_type, severity, details in detected_events:
                    log_entry = InterruptionLog(
                        session_id=active_session.id if active_session is not None else None,
                        type=event_type.value,
                        severity=severity,
                        timestamp=now,
                        source=self._source,
                        details=details,
                    )
                    db.add(log_entry)
                    created_interruptions.append(log_entry)
                    if active_session is not None:
                        active_session.interruption_count += 1

            db.commit()
            db.refresh(reading)
            for item in created_interruptions:
                db.refresh(item)

        self._last_ldr = packet.ldr
        self._last_noise = packet.noise

        reading_payload = SensorReadingResponse.model_validate(reading).model_dump(mode="json")
        await self._ws_manager.broadcast("sensor_reading", reading_payload)

        for item in created_interruptions:
            interruption_payload = InterruptionResponse.model_validate(item).model_dump(mode="json")
            await self._ws_manager.broadcast("interruption_detected", interruption_payload)

    def _detect_interruptions(
        self,
        packet: ArduinoSensorPacket,
    ) -> list[tuple[InterruptionType, float, str]]:
        """Evaluate a telemetry packet against knock, noise, and light-change thresholds."""
        events: list[tuple[InterruptionType, float, str]] = []

        if packet.knock:
            severity = min(100.0, max(50.0, round(packet.noise, 2)))
            events.append(
                (
                    InterruptionType.KNOCK,
                    severity,
                    f"Door knock / vibration detected ({packet.noise:.1f} dB)",
                )
            )
        elif packet.noise >= self._noise_threshold_db and (
            self._last_noise is None
            or self._last_noise < self._noise_threshold_db
            or packet.noise > self._last_noise
        ):
            severity = min(100.0, round(packet.noise, 2))
            events.append(
                (
                    InterruptionType.NOISE,
                    severity,
                    f"High ambient noise detected ({packet.noise:.1f} dB)",
                )
            )

        if self._last_ldr is not None:
            delta = abs(packet.ldr - self._last_ldr)
            if delta >= self._light_delta_threshold:
                severity = min(100.0, round((delta / 1023.0) * 100.0, 2))
                events.append(
                    (
                        InterruptionType.LIGHT,
                        severity,
                        f"Sudden light change detected (LDR {self._last_ldr} -> {packet.ldr})",
                    )
                )

        return events
