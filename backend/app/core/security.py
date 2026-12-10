"""Password hashing, JWT creation and cookie helpers.

Security decisions:
- Argon2id is used for password storage.
- JWTs live in an HttpOnly cookie, never in localStorage.
- A `ver` claim (token_version) lets password changes revoke every old token.
- A readable CSRF cookie plus an `X-CSRF-Token` header protects unsafe methods
  using the double-submit pattern.
"""

from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

import jwt
from fastapi import Response
from pwdlib import PasswordHash

from app.core.config import settings

SESSION_COOKIE = "hestia_session"
CSRF_COOKIE = "hestia_csrf"
CSRF_HEADER = "X-CSRF-Token"

password_hasher = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return password_hasher.verify(password, password_hash)
    except (ValueError, TypeError):
        return False


def create_access_token(user_id: str, role: str, token_version: int) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "role": role,
        "ver": token_version,
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
        "iss": "hestia-api",
        "aud": "hestia-web",
    }
    return jwt.encode(payload, settings.require_jwt_secret(), algorithm=settings.jwt_algorithm)


def decode_access_token(token: str) -> dict[str, object]:
    return jwt.decode(
        token,
        settings.require_jwt_secret(),
        algorithms=[settings.jwt_algorithm],
        audience="hestia-web",
        issuer="hestia-api",
    )


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def constant_time_equal(left: str, right: str) -> bool:
    return secrets.compare_digest(left.encode(), right.encode())


def set_csrf_cookie(response: Response, csrf_token: str) -> None:
    """Set only the readable CSRF cookie (used before the login request)."""
    response.set_cookie(
        CSRF_COOKIE,
        csrf_token,
        max_age=settings.access_token_minutes * 60,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def set_session_cookies(response: Response, token: str, csrf_token: str) -> None:
    max_age = settings.access_token_minutes * 60
    response.set_cookie(
        SESSION_COOKIE,
        token,
        max_age=max_age,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )
    # Readable by JavaScript on purpose: it is the double-submit CSRF value.
    response.set_cookie(
        CSRF_COOKIE,
        csrf_token,
        max_age=max_age,
        httponly=False,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
    )


def clear_session_cookies(response: Response) -> None:
    response.delete_cookie(SESSION_COOKIE, path="/", secure=settings.cookie_secure, httponly=True)
    response.delete_cookie(CSRF_COOKIE, path="/", secure=settings.cookie_secure)
