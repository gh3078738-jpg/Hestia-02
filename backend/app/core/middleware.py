"""ASGI middleware that keeps public responses safe by default."""

from __future__ import annotations

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response

from app.core.security import CSRF_COOKIE, CSRF_HEADER, constant_time_equal
from app.core.errors import error_payload

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
# Endpoints that must work before a browser session exists.
CSRF_EXEMPT = {"/api/health"}


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add conservative security headers to every response."""

    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "no-referrer")
        response.headers.setdefault("Cross-Origin-Opener-Policy", "same-origin")
        response.headers.setdefault(
            "Content-Security-Policy",
            "default-src 'self'; img-src 'self' data:; "
            "style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'",
        )
        return response


class CsrfMiddleware(BaseHTTPMiddleware):
    """Double-submit CSRF protection for every unsafe request.

    The browser must send the value of the readable `hestia_csrf` cookie in the
    `X-CSRF-Token` header. Cross-site pages cannot read the cookie, so they
    cannot forge this header.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        if request.method in SAFE_METHODS or request.url.path in CSRF_EXEMPT:
            return await call_next(request)

        cookie_token = request.cookies.get(CSRF_COOKIE)
        header_token = request.headers.get(CSRF_HEADER)
        if not cookie_token or not header_token or not constant_time_equal(cookie_token, header_token):
            return JSONResponse(
                status_code=403,
                content=error_payload("csrf_failed", "Sessão inválida. Recarregue a página e tente novamente."),
            )
        return await call_next(request)
