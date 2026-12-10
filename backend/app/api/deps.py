"""FastAPI dependencies: authentication, authorization and request metadata."""

from __future__ import annotations

from collections.abc import Callable

from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.enums import ADMIN_ROLES, Role
from app.core.errors import ApiError
from app.core.security import SESSION_COOKIE, decode_access_token
from app.db.models import User
from app.db.session import get_db


def get_client_ip(request: Request) -> str:
    """Best-effort client IP; trusts the proxy header only in deployments."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def get_current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise ApiError(401, "not_authenticated", "Faça login para continuar.")

    try:
        payload = decode_access_token(token)
    except Exception:  # noqa: BLE001 - any decoding error means an invalid session
        raise ApiError(401, "invalid_session", "Sua sessão expirou. Entre novamente.") from None

    user = db.scalar(select(User).where(User.id == str(payload.get("sub"))))
    if user is None:
        raise ApiError(401, "invalid_session", "Sua sessão expirou. Entre novamente.")
    if user.status != "ACTIVE":
        raise ApiError(403, "account_inactive", "Esta conta está inativa.")
    if int(payload.get("ver", -1)) != user.token_version:
        raise ApiError(401, "session_revoked", "Sua sessão foi encerrada. Entre novamente.")
    return user


def require_roles(*roles: Role) -> Callable[..., User]:
    allowed = {str(role) for role in roles}

    def dependency(user: User = Depends(get_current_user)) -> User:
        if str(user.role) not in allowed:
            raise ApiError(403, "forbidden", "Você não tem permissão para esta ação.")
        return user

    return dependency


require_authenticated = get_current_user
require_admin = require_roles(Role.ADMIN, Role.SUPER_ADMIN)
require_super_admin = require_roles(Role.SUPER_ADMIN)
require_staff = require_roles(Role.SUPER_ADMIN, Role.ADMIN, Role.PORTER)


def is_admin_user(user: User) -> bool:
    return user.role in ADMIN_ROLES
