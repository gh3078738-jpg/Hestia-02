"""Block, unit and shared-space schemas."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field, field_validator

from app.core.enums import UnitStatus
from app.schemas.common import ORMModel


class BlockOut(ORMModel):
    id: str
    name: str
    address: str | None = None
    description: str | None = None
    status: str
    units_count: int = 0
    created_at: datetime


class BlockCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    address: str | None = Field(default=None, max_length=255)
    description: str | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()


class BlockUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    address: str | None = Field(default=None, max_length=255)
    description: str | None = None
    status: UnitStatus | None = None


class UnitOut(ORMModel):
    id: str
    number: str
    block_id: str
    block_name: str
    status: str
    residents_count: int = 0
    occupancy: str = "AVAILABLE"
    created_at: datetime


class UnitCreate(BaseModel):
    block_id: str
    number: str = Field(min_length=1, max_length=40)

    @field_validator("number")
    @classmethod
    def clean_number(cls, value: str) -> str:
        return value.strip()


class UnitUpdate(BaseModel):
    block_id: str | None = None
    number: str | None = Field(default=None, min_length=1, max_length=40)
    status: UnitStatus | None = None


class SpaceOut(ORMModel):
    id: str
    name: str
    description: str | None = None
    capacity: int | None = None
    location: str | None = None
    status: str
    created_at: datetime


class SpaceCreate(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    description: str | None = None
    capacity: int | None = Field(default=None, ge=1, le=5000)
    location: str | None = Field(default=None, max_length=255)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()


class SpaceUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=160)
    description: str | None = None
    capacity: int | None = Field(default=None, ge=1, le=5000)
    location: str | None = Field(default=None, max_length=255)
    status: UnitStatus | None = None
