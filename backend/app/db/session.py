"""Engine/session lifecycle and SQLite safety pragmas."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import BACKEND_DIR, settings

connect_args: dict[str, object] = {}
if settings.is_sqlite:
    # check_same_thread is required only because the test suite shares a file DB.
    connect_args = {"check_same_thread": False, "timeout": 20}

engine: Engine = create_engine(
    settings.database_url,
    connect_args=connect_args,
    pool_pre_ping=True,
)


if settings.is_sqlite:

    @event.listens_for(engine, "connect")
    def configure_sqlite(dbapi_connection, _record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA busy_timeout=20000")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def run_migrations() -> None:
    """Apply Alembic migrations using the same settings as the API."""
    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    config.set_main_option("sqlalchemy.url", settings.database_url.replace("%", "%%"))
    command.upgrade(config, "head")


def sqlite_database_path() -> Path:
    if not settings.is_sqlite:
        raise RuntimeError("Backups are only implemented for SQLite in this project.")
    raw = settings.database_url.removeprefix("sqlite:///")
    return Path(raw) if Path(raw).is_absolute() else BACKEND_DIR / raw
