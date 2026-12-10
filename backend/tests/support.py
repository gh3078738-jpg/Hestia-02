"""Helpers that create realistic fixtures and authenticate test clients."""

from __future__ import annotations

from contextlib import contextmanager
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.core.security import hash_password
from app.db.models import (
    Block,
    ResidentProfile,
    Space,
    Unit,
    UnitResident,
    User,
)
from app.db.session import SessionLocal
from app.main import app
from tests.config import PASSWORD


def make_cpf(base_nine: str) -> str:
    digits = "".join(ch for ch in base_nine if ch.isdigit())[:9]
    for length in (9, 10):
        total = sum(
            int(digit) * weight
            for digit, weight in zip(digits[:length], range(length + 1, 1, -1))
        )
        check = (total * 10) % 11
        digits += str(0 if check == 10 else check)
    return digits


def csrf_token(client: TestClient) -> str:
    return client.get("/api/auth/csrf").json()["csrf_token"]


def login(client: TestClient, email: str, password: str = PASSWORD):
    token = csrf_token(client)
    response = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
        headers={"X-CSRF-Token": token},
    )
    if response.status_code == 200:
        # Login rotates the CSRF token; keep the client header in sync.
        client.headers["X-CSRF-Token"] = response.json()["csrf_token"]
    return response


def mutate(client: TestClient, method: str, url: str, **kwargs):
    """Unsafe request with the current CSRF pair automatically attached."""
    headers = dict(kwargs.pop("headers", {}))
    headers["X-CSRF-Token"] = client.cookies.get("hestia_csrf", "")
    return client.request(method, url, headers=headers, **kwargs)


@contextmanager
def session_as(email: str, password: str = PASSWORD):
    with TestClient(app) as client:
        response = login(client, email, password)
        assert response.status_code == 200, response.text
        yield client


def create_user(
    session,
    *,
    name: str,
    email: str,
    role: str,
    cpf: str | None = None,
    password: str = PASSWORD,
) -> User:
    user = User(
        name=name,
        email=email,
        password_hash=hash_password(password),
        role=role,
        status="ACTIVE",
    )
    if role == "RESIDENT":
        user.resident_profile = ResidentProfile(cpf=cpf, phone="(21) 90000-0000")
    session.add(user)
    session.flush()
    return user


def seed_base() -> dict[str, str]:
    """Create the minimum organization used by most tests."""
    with SessionLocal() as session:
        block = Block(name="Bloco Teste", address="Rua Teste, 1")
        session.add(block)
        session.flush()
        unit_a = Unit(block_id=block.id, number="101")
        unit_b = Unit(block_id=block.id, number="102")
        space = Space(name="Salão", capacity=40)
        session.add_all([unit_a, unit_b, space])
        session.flush()

        super_admin = create_user(
            session, name="Super", email="super@test.local", role="SUPER_ADMIN"
        )
        admin = create_user(session, name="Admin", email="admin@test.local", role="ADMIN")
        porter = create_user(session, name="Porteiro", email="porter@test.local", role="PORTER")
        resident = create_user(
            session,
            name="Morador Um",
            email="morador@test.local",
            role="RESIDENT",
            cpf=make_cpf("529982247"),
        )
        resident_two = create_user(
            session,
            name="Morador Dois",
            email="morador2@test.local",
            role="RESIDENT",
            cpf=make_cpf("111444777"),
        )
        session.add_all(
            [
                UnitResident(
                    unit_id=unit_a.id,
                    resident_id=resident.resident_profile.id,
                    relation="OWNER",
                    is_primary=True,
                    moved_in_at=datetime.now(timezone.utc) - timedelta(days=365),
                ),
                UnitResident(
                    unit_id=unit_b.id,
                    resident_id=resident_two.resident_profile.id,
                    relation="OWNER",
                    is_primary=True,
                    moved_in_at=datetime.now(timezone.utc) - timedelta(days=200),
                ),
            ]
        )
        session.commit()

        return {
            "block_id": block.id,
            "unit_a": unit_a.id,
            "unit_b": unit_b.id,
            "space_id": space.id,
            "super_id": super_admin.id,
            "admin_id": admin.id,
            "porter_id": porter.id,
            "resident_id": resident.id,
            "resident_two_id": resident_two.id,
        }
