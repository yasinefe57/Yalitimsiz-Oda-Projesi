"""Domain enumerations shared across ORM models and schemas."""

from enum import StrEnum


class RoomMode(StrEnum):
    """Supported room availability modes."""

    FOCUS = "FOCUS"
    AVAILABLE = "AVAILABLE"


class LedColor(StrEnum):
    """Physical LED indicator colors."""

    RED = "RED"
    GREEN = "GREEN"
    AMBER = "AMBER"


class InterruptionType(StrEnum):
    """Supported interruption event categories."""

    KNOCK = "knock"
    LIGHT = "light"
    NOISE = "noise"
