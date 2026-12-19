"""Application settings loaded from environment variables and .env files."""

from functools import lru_cache
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Strongly-typed application configuration."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    app_name: str = "OdakGuard IoT API"
    app_version: str = "0.1.0"
    app_env: Literal["development", "staging", "production", "test"] = "development"

    backend_host: str = "127.0.0.1"
    backend_port: int = Field(default=8000, ge=1, le=65535)

    database_url: str = "sqlite:///./odakguard.db"

    api_key: str = Field(
        default="odakguard-local-dev-key-change-me",
        min_length=8,
    )
    ws_token: str = Field(
        default="odakguard-ws-dev-token-change-me",
        min_length=8,
    )

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    rate_limit_per_minute: int = Field(default=120, ge=1, le=10000)

    hardware_mode: Literal["simulator", "serial"] = "simulator"
    serial_port: str = "COM3"
    serial_baudrate: int = Field(default=9600, ge=300, le=115200)
    simulator_interval_sec: float = Field(default=1.0, gt=0.0, le=60.0)

    ws_heartbeat_interval_sec: float = Field(default=25.0, ge=1.0, le=300.0)

    @field_validator("cors_origins")
    @classmethod
    def validate_cors_origins(cls, value: str) -> str:
        """Disallow wildcard '*' origins to enforce strict CORS."""
        origins = [origin.strip() for origin in value.split(",") if origin.strip()]
        if "*" in origins:
            raise ValueError("Wildcard '*' is not allowed in CORS_ORIGINS.")
        return ",".join(origins)

    @property
    def cors_origins_list(self) -> list[str]:
        """Return parsed list of allowed CORS origins."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return cached Settings instance."""
    return Settings()
