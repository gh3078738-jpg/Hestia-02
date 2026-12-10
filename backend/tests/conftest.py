"""Shared test configuration.

Environment is configured before importing the app so the engine always points
at an isolated SQLite file, never the developer database.
"""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

TEST_DB = Path(tempfile.gettempdir()) / "hestia-pytest.db"
TEST_DB.unlink(missing_ok=True)

os.environ["ENVIRONMENT"] = "test"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["JWT_SECRET"] = "test-secret-with-more-than-thirty-two-characters-2026"
os.environ["FRONTEND_ORIGIN"] = "http://testserver"
os.environ["AUTO_MIGRATE"] = "false"
os.environ["SEED_DEMO"] = "false"
os.environ["SUPER_ADMIN_PASSWORD"] = "Super-Admin-Password-2026!"
os.environ["DEMO_PASSWORD"] = "Demo-Password-2026!"
os.environ["SUPER_ADMIN_EMAIL"] = "super@test.local"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import delete  # noqa: E402

from app.db.base import Base  # noqa: E402
from app.db import models  # noqa: E402,F401
from app.db.session import SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from tests.config import PASSWORD  # noqa: E402,F401


def clear_tables() -> None:
    with engine.begin() as connection:
        for table in reversed(Base.metadata.sorted_tables):
            connection.execute(delete(table))


@pytest.fixture(scope="session", autouse=True)
def create_schema():
    Base.metadata.create_all(engine)
    yield
    Base.metadata.drop_all(engine)


@pytest.fixture()
def client():
    """A clean database and a logged-out HTTP client for each test."""
    with TestClient(app) as test_client:
        clear_tables()
        yield test_client


@pytest.fixture()
def db_session():
    with SessionLocal() as session:
        yield session
