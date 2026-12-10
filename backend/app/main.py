"""FastAPI application factory."""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.api.routes import api_router
from app.core.config import BACKEND_DIR, settings
from app.core.errors import register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import CsrfMiddleware, SecurityHeadersMiddleware
from app.db.session import run_migrations
from app.static_files import SPAStaticFiles

logger = logging.getLogger("hestia.app")

# `pnpm build` writes to <repo>/dist; the API serves it from there.
FRONTEND_DIR = BACKEND_DIR.parent / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    configure_logging()
    if settings.auto_migrate:
        logger.info("Applying database migrations")
        run_migrations()
    logger.info("Héstia API ready (environment=%s)", settings.environment)
    yield


def create_app() -> FastAPI:
    configure_logging()
    app = FastAPI(
        title="Héstia API",
        version="1.0.0",
        description="Condominium management API with cookie sessions and CSRF protection.",
        docs_url=None if settings.is_production else "/api/docs",
        redoc_url=None,
        openapi_url=None if settings.is_production else "/api/openapi.json",
        lifespan=lifespan,
    )

    register_error_handlers(app)

    if settings.trusted_hosts:
        app.add_middleware(TrustedHostMiddleware, allowed_hosts=settings.trusted_hosts)

    # Order matters: the last middleware added is the outermost one.
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_middleware(CsrfMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-CSRF-Token"],
        expose_headers=["X-Request-ID"],
        max_age=600,
    )

    app.include_router(api_router)

    # Mounted last so API routes always win. Only exists after a frontend build.
    if FRONTEND_DIR.is_dir():
        app.mount("/", SPAStaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")

    return app


app = create_app()
