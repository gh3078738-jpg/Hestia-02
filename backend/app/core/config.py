"""Typed application settings loaded from environment variables.

Secrets are never given safe defaults. The setup script generates strong
values; a manually started API without JWT_SECRET fails loudly instead of
running with a predictable secret.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    environment: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./hestia.db"

    jwt_secret: SecretStr = SecretStr("")
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 480

    frontend_origin: str = "http://localhost:3000"
    cookie_secure: bool = False

    super_admin_email: str = "admin@hestia.local"
    super_admin_name: str = "Administração Héstia"
    super_admin_password: SecretStr | None = None

    seed_demo: bool = True
    demo_password: SecretStr | None = None

    auto_migrate: bool = True
    allowed_hosts: str = ""

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_database_url(cls, value: object) -> object:
        """Accept the old Prisma-style `file:` URL as a convenience."""
        if isinstance(value, str) and value.startswith("file:"):
            return f"sqlite:///{value.removeprefix('file:')}"
        return value

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.frontend_origin.split(",") if origin.strip()]

    @property
    def trusted_hosts(self) -> list[str]:
        return [host.strip() for host in self.allowed_hosts.split(",") if host.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.database_url.startswith("sqlite")

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    def require_jwt_secret(self) -> str:
        secret = self.jwt_secret.get_secret_value()
        if len(secret) < 32:
            raise RuntimeError(
                "JWT_SECRET must contain at least 32 characters. Run `pnpm setup` to generate one."
            )
        return secret

    def require_super_admin_password(self) -> str:
        if self.super_admin_password is None or not self.super_admin_password.get_secret_value():
            raise RuntimeError(
                "SUPER_ADMIN_PASSWORD is required to create the first síndico account. "
                "Run `pnpm setup` to generate a secure value."
            )
        return self.super_admin_password.get_secret_value()


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
