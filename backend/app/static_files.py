"""Serve the built React app from the API process.

The API serves the compiled frontend itself, so both share one origin. That
keeps the HttpOnly session cookie and the CSRF double-submit cookie on the same
site, so no CORS or proxy is needed in production.
"""

from __future__ import annotations

from pathlib import Path

from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles
from starlette.types import Scope


class SPAStaticFiles(StaticFiles):
    """StaticFiles that falls back to ``index.html`` for client-side routes."""

    async def get_response(self, path: str, scope: Scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as error:
            if error.status_code != 404 or not self._is_client_route(path):
                raise
            return await super().get_response("index.html", scope)

    @staticmethod
    def _is_client_route(path: str) -> bool:
        # Never mask a missing API route or an asset with the SPA shell.
        if path == "api" or path.startswith("api/"):
            return False
        return Path(path).suffix == ""
