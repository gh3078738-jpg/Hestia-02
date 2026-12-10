"""Domain-specific Pydantic schemas.

Import from the individual modules (`app.schemas.users`, etc.) so imports stay
explicit; this package init only exists to mark the package.
"""

from app.schemas.common import MessageResponse, Page, Pagination

__all__ = ["MessageResponse", "Page", "Pagination"]
