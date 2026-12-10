"""Bootstrap and demo-seed idempotency."""

from __future__ import annotations

from sqlalchemy import func, select

from app.bootstrap import ensure_super_admin, seed_demo
from app.core.config import settings
from app.core.validation import validate_cpf
from app.db.models import Block, ResidentProfile, User
from app.db.session import SessionLocal
from tests.support import login


def test_super_admin_is_created_once(client):
    with SessionLocal() as session:
        assert ensure_super_admin(session) is True
        assert ensure_super_admin(session) is False
        total = int(session.scalar(select(func.count()).select_from(User)) or 0)
        assert total == 1
        admin = session.scalar(select(User))
        assert admin.role == "SUPER_ADMIN"

    # Bootstrap uses the configured password, never a built-in default.
    assert (
        login(
            client,
            settings.super_admin_email,
            settings.super_admin_password.get_secret_value(),
        ).status_code
        == 200
    )


def test_demo_seed_is_idempotent_and_uses_generated_password(client, monkeypatch):
    monkeypatch.setattr(settings, "seed_demo", True)
    with SessionLocal() as session:
        ensure_super_admin(session)
        assert seed_demo(session) is True
        blocks = int(session.scalar(select(func.count()).select_from(Block)) or 0)
        residents = int(session.scalar(select(func.count()).select_from(ResidentProfile)) or 0)
        assert blocks == 2
        assert residents == 5
        for profile in session.scalars(select(ResidentProfile)).all():
            assert validate_cpf(profile.cpf)

        # Running again must not duplicate anything.
        assert seed_demo(session) is False
        assert int(session.scalar(select(func.count()).select_from(Block)) or 0) == blocks

    response = login(client, "ana@hestia.local", "Demo-Password-2026!")
    assert response.status_code == 200
    assert response.json()["user"]["role"] == "RESIDENT"
