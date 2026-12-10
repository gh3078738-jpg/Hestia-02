"""Authentication endpoints: CSRF bootstrap, login, logout, session, password."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_user
from app.core.errors import ApiError
from app.core.rate_limit import login_throttle
from app.core.security import (
    clear_session_cookies,
    create_access_token,
    hash_password,
    new_csrf_token,
    set_csrf_cookie,
    set_session_cookies,
    verify_password,
)
from app.db.models import User
from app.db.session import get_db
from app.schemas.auth import ChangePasswordInput, CsrfResponse, LoginInput, LoginResponse
from app.schemas.common import MessageResponse
from app.services.audit import record_audit
from app.services.serializers import serialize_session_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.get("/csrf", response_model=CsrfResponse)
def issue_csrf(request: Request, response: Response) -> CsrfResponse:
    """Return a CSRF token and mirror it in a readable cookie.

    The SPA calls this on boot so the first login request already has the
    double-submit pair.
    """
    response.headers["Cache-Control"] = "no-store"
    token = request.cookies.get("hestia_csrf") or new_csrf_token()
    set_csrf_cookie(response, token)
    return CsrfResponse(csrf_token=token)


@router.post("/login", response_model=LoginResponse)
def login(
    payload: LoginInput,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> LoginResponse:
    email = payload.email.lower().strip()
    throttle_key = f"{get_client_ip(request)}:{email}"
    login_throttle.check(throttle_key)

    user = db.scalar(select(User).where(func.lower(User.email) == email))
    # Always run a hash comparison so timing does not reveal valid emails.
    password_ok = verify_password(payload.password, user.password_hash) if user else False

    if user is None or not password_ok:
        login_throttle.fail(throttle_key)
        record_audit(
            db,
            actor=user,
            action="auth.login_failed",
            entity="user",
            entity_id=user.id if user else None,
            ip_address=get_client_ip(request),
        )
        db.commit()
        raise ApiError(401, "invalid_credentials", "E-mail ou senha inválidos.")

    if user.status != "ACTIVE":
        login_throttle.fail(throttle_key)
        raise ApiError(403, "account_inactive", "Esta conta está inativa. Fale com a administração.")

    login_throttle.success(throttle_key)
    user.last_login_at = datetime.now(timezone.utc)
    record_audit(
        db,
        actor=user,
        action="auth.login",
        entity="user",
        entity_id=user.id,
        ip_address=get_client_ip(request),
    )
    db.commit()

    csrf_token = new_csrf_token()
    set_session_cookies(response, create_access_token(user.id, user.role, user.token_version), csrf_token)
    return LoginResponse(user=serialize_session_user(user), csrf_token=csrf_token)


@router.post("/logout", response_model=MessageResponse)
def logout(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    record_audit(
        db,
        actor=user,
        action="auth.logout",
        entity="user",
        entity_id=user.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    clear_session_cookies(response)
    return MessageResponse(message="Sessão encerrada.")


@router.get("/me", response_model=LoginResponse)
def me(
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
) -> LoginResponse:
    """Return the current user and synchronize the SPA with the CSRF cookie."""
    response.headers["Cache-Control"] = "no-store"
    csrf_token = request.cookies.get("hestia_csrf") or new_csrf_token()
    set_csrf_cookie(response, csrf_token)
    return LoginResponse(user=serialize_session_user(user), csrf_token=csrf_token)


@router.post("/change-password", response_model=LoginResponse)
def change_password(
    payload: ChangePasswordInput,
    request: Request,
    response: Response,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LoginResponse:
    if not verify_password(payload.current_password, user.password_hash):
        raise ApiError(422, "invalid_current_password", "A senha atual não confere.")

    user.password_hash = hash_password(payload.new_password)
    # Invalidates every token issued before this change, including this one.
    user.token_version += 1
    record_audit(
        db,
        actor=user,
        action="auth.password_changed",
        entity="user",
        entity_id=user.id,
        ip_address=get_client_ip(request),
    )
    db.commit()

    csrf_token = new_csrf_token()
    set_session_cookies(response, create_access_token(user.id, user.role, user.token_version), csrf_token)
    return LoginResponse(user=serialize_session_user(user), csrf_token=csrf_token)
