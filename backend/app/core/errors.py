"""One error envelope for the whole API.

Frontend code only needs to understand:
{"error": {"code": "...", "message": "...", "fields": ["..."]}}
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("hestia.errors")


def error_payload(code: str, message: str, fields: list[str] | None = None) -> dict[str, Any]:
    payload: dict[str, Any] = {"error": {"code": code, "message": message}}
    if fields:
        payload["error"]["fields"] = fields
    return payload


class ApiError(HTTPException):
    """HTTPException with a stable machine-readable code."""

    def __init__(self, status_code: int, code: str, message: str, fields: list[str] | None = None):
        super().__init__(status_code=status_code, detail=message)
        self.code = code
        self.fields = fields


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def handle_api_error(_request: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=error_payload(exc.code, str(exc.detail), exc.fields),
        )

    @app.exception_handler(StarletteHTTPException)
    async def handle_http_error(_request: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {401: "unauthorized", 403: "forbidden", 404: "not_found", 409: "conflict"}.get(
            exc.status_code, "http_error"
        )
        message = exc.detail if isinstance(exc.detail, str) else "Não foi possível concluir a operação."
        return JSONResponse(status_code=exc.status_code, content=error_payload(code, message))

    @app.exception_handler(RequestValidationError)
    async def handle_validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        fields = []
        messages = []
        for item in exc.errors():
            location = ".".join(str(part) for part in item.get("loc", []) if part != "body")
            if location:
                fields.append(location)
            messages.append(f"{location}: {item.get('msg', 'valor inválido')}" if location else item.get("msg", "valor inválido"))
        return JSONResponse(
            status_code=422,
            content=error_payload("validation_error", "; ".join(messages) or "Dados inválidos.", fields),
        )

    @app.exception_handler(Exception)
    async def handle_unexpected(_request: Request, exc: Exception) -> JSONResponse:
        # Never leak stack traces or database details to the browser.
        logger.exception("Unhandled error: %s", exc)
        return JSONResponse(
            status_code=500,
            content=error_payload("internal_error", "Erro interno. Tente novamente em instantes."),
        )
