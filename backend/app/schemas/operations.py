"""Operational schemas: reservations, visitors, packages, maintenance, vehicles."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field, field_validator, model_validator

from app.core.enums import (
    MaintenanceStatus,
    PackageStatus,
    ReservationStatus,
    VisitorKind,
    VisitorStatus,
)
from app.core.validation import normalize_plate, parse_time_to_minutes
from app.schemas.common import ORMModel

# ---------------------------------------------------------------------------
# Reservations
# ---------------------------------------------------------------------------


class ReservationOut(BaseModel):
    id: str
    space_id: str
    space_name: str
    unit_id: str
    unit_label: str
    resident_user_id: str
    resident_name: str
    date: date
    start: str
    end: str
    status: str
    notes: str | None = None
    created_at: datetime


class ReservationCreate(BaseModel):
    space_id: str
    date: date
    start: str
    end: str
    notes: str | None = Field(default=None, max_length=255)
    # Staff create reservations on behalf of a resident; the resident is required.
    resident_user_id: str | None = None

    @field_validator("start", "end")
    @classmethod
    def check_time(cls, value: str) -> str:
        parse_time_to_minutes(value)
        return value

    @model_validator(mode="after")
    def ordered_range(self) -> ReservationCreate:
        if parse_time_to_minutes(self.start) >= parse_time_to_minutes(self.end):
            raise ValueError("O horário final deve ser posterior ao inicial.")
        return self


class ReservationStatusUpdate(BaseModel):
    status: ReservationStatus


# ---------------------------------------------------------------------------
# Visitors
# ---------------------------------------------------------------------------


class VisitorOut(ORMModel):
    id: str
    name: str
    kind: str
    unit_id: str | None = None
    unit_label: str | None = None
    entry_at: datetime
    exit_at: datetime | None = None
    status: str


class VisitorCreate(BaseModel):
    name: str = Field(min_length=2, max_length=160)
    kind: VisitorKind = VisitorKind.VISITOR
    unit_id: str | None = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return value.strip()


class VisitorUpdate(BaseModel):
    status: VisitorStatus | None = None
    exit_now: bool = False


# ---------------------------------------------------------------------------
# Packages
# ---------------------------------------------------------------------------


class PackageOut(ORMModel):
    id: str
    description: str
    unit_id: str
    unit_label: str
    recipient: str | None = None
    received_at: datetime
    picked_up_at: datetime | None = None
    status: str


class PackageCreate(BaseModel):
    description: str = Field(min_length=2, max_length=255)
    unit_id: str
    recipient: str | None = Field(default=None, max_length=160)


class PackageUpdate(BaseModel):
    status: PackageStatus | None = None
    picked_up: bool = False


# ---------------------------------------------------------------------------
# Maintenance
# ---------------------------------------------------------------------------


class MaintenanceOut(ORMModel):
    id: str
    title: str
    description: str
    unit_id: str | None = None
    unit_label: str | None = None
    unit_block_id: str | None = None
    location: str | None = None
    status: str
    opened_at: datetime
    closed_at: datetime | None = None


class MaintenanceCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(min_length=3, max_length=4000)
    unit_id: str | None = None
    location: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def location_required_without_unit(self) -> MaintenanceCreate:
        if not self.unit_id and not (self.location and self.location.strip()):
            raise ValueError("Informe o local do problema para chamados sem unidade.")
        return self


class MaintenanceUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=180)
    description: str | None = Field(default=None, min_length=3, max_length=4000)
    unit_id: str | None = None
    location: str | None = Field(default=None, max_length=255)
    status: MaintenanceStatus | None = None


# ---------------------------------------------------------------------------
# Vehicles
# ---------------------------------------------------------------------------


class VehicleOut(ORMModel):
    id: str
    plate: str
    brand: str | None = None
    model: str | None = None
    color: str | None = None
    unit_id: str
    unit_label: str
    created_at: datetime


class VehicleCreate(BaseModel):
    plate: str
    brand: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=100)
    color: str | None = Field(default=None, max_length=60)
    # Staff register a vehicle on behalf of a resident; the unit is derived.
    resident_user_id: str | None = None

    @field_validator("plate")
    @classmethod
    def check_plate(cls, value: str) -> str:
        return normalize_plate(value)


class VehicleUpdate(BaseModel):
    plate: str | None = None
    brand: str | None = Field(default=None, max_length=100)
    model: str | None = Field(default=None, max_length=100)
    color: str | None = Field(default=None, max_length=60)
    resident_user_id: str | None = None

    @field_validator("plate")
    @classmethod
    def check_plate(cls, value: str | None) -> str | None:
        return normalize_plate(value) if value else value
