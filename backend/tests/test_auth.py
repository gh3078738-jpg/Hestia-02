"""Authentication, cookie and CSRF behavior."""

from __future__ import annotations

from fastapi.testclient import TestClient

from app.core.security import CSRF_COOKIE, SESSION_COOKIE
from app.db.session import SessionLocal
from app.db.models import User
from app.main import app
from tests.config import PASSWORD
from tests.support import csrf_token, login, mutate, seed_base


def test_health(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_login_requires_csrf(client):
    seed_base()
    response = client.post(
        "/api/auth/login",
        json={"email": "admin@test.local", "password": PASSWORD},
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "csrf_failed"


def test_csrf_header_must_match_cookie(client):
    seed_base()
    csrf_token(client)
    response = client.post(
        "/api/auth/login",
        json={"email": "admin@test.local", "password": PASSWORD},
        headers={"X-CSRF-Token": "wrong-token"},
    )
    assert response.status_code == 403


def test_login_me_and_logout(client):
    seed_base()
    response = login(client, "admin@test.local")
    assert response.status_code == 200
    body = response.json()
    assert body["user"]["role"] == "ADMIN"
    assert SESSION_COOKIE in response.cookies
    assert CSRF_COOKIE in response.cookies

    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["email"] == "admin@test.local"
    assert me.json()["csrf_token"] == body["csrf_token"]

    logout = mutate(client, "POST", "/api/auth/logout")
    assert logout.status_code == 200
    assert client.get("/api/auth/me").status_code == 401

    fresh_csrf = client.get("/api/auth/csrf")
    assert fresh_csrf.headers["cache-control"] == "no-store"
    assert fresh_csrf.json()["csrf_token"] != body["csrf_token"]
    second_login = login(client, "morador@test.local")
    assert second_login.status_code == 200
    assert second_login.json()["user"]["role"] == "RESIDENT"


def test_invalid_credentials_are_generic(client):
    seed_base()
    response = login(client, "admin@test.local", "wrong-password")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"
    assert "senha" in response.json()["error"]["message"].lower()


def test_inactive_user_cannot_login(client):
    seed_base()
    with SessionLocal() as session:
        user = session.query(User).filter_by(email="porter@test.local").one()
        user.status = "INACTIVE"
        session.commit()
    response = login(client, "porter@test.local")
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "account_inactive"


def test_login_throttle_blocks_after_five_failures(client):
    seed_base()
    csrf_token(client)
    for _ in range(5):
        response = client.post(
            "/api/auth/login",
            json={"email": "nobody@test.local", "password": "wrong"},
            headers={"X-CSRF-Token": client.cookies.get(CSRF_COOKIE)},
        )
        assert response.status_code in (401, 403)
    blocked = client.post(
        "/api/auth/login",
        json={"email": "nobody@test.local", "password": "wrong"},
        headers={"X-CSRF-Token": client.cookies.get(CSRF_COOKIE)},
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "too_many_attempts"


def test_password_change_revokes_previous_session(client):
    seed_base()
    login(client, "morador@test.local")
    old_session = client.cookies.get(SESSION_COOKIE)
    assert old_session

    change = mutate(
        client,
        "POST",
        "/api/auth/change-password",
        json={
            "current_password": PASSWORD,
            "new_password": "Brand-New-Password-2026!",
        },
    )
    assert change.status_code == 200, change.text

    # The new cookie keeps working.
    assert client.get("/api/auth/me").status_code == 200

    # Replaying the old token fails because token_version changed.
    old_client = TestClient(app)
    old_client.cookies.set(SESSION_COOKIE, old_session)
    replayed = old_client.get("/api/auth/me")
    assert replayed.status_code == 401
    assert replayed.json()["error"]["code"] == "session_revoked"


def test_wrong_current_password_does_not_change_it(client):
    seed_base()
    login(client, "morador@test.local")
    response = mutate(
        client,
        "POST",
        "/api/auth/change-password",
        json={"current_password": "not-the-password", "new_password": "Another-Password-2026!"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_current_password"
