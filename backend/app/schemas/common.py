"""Shared schema building blocks.

Every list endpoint returns the same pagination envelope so the frontend can
reuse one table/pagination component across all modules.
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated, Generic, TypeVar

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.core.validation import validate_email_address

T = TypeVar("T")

# Email type that accepts local demo domains such as `admin@hestia.local`.
Email = Annotated[str, AfterValidator(validate_email_address)]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int = Field(ge=0)
    page: int = Field(ge=1)
    page_size: int = Field(ge=1, le=100)


class Pagination(BaseModel):
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)
    search: str | None = Field(default=None, max_length=120)


class MessageResponse(BaseModel):
    message: str


class IdName(ORMModel):
    id: str
    name: str


class Timestamped(ORMModel):
    created_at: datetime
    updated_at: datetime


class DateRange(BaseModel):
    start: date | None = None
    end: date | None = None
