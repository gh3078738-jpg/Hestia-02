"""Dashboard aggregate response."""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.communication import NoticeOut
from app.schemas.operations import MaintenanceOut, PackageOut, ReservationOut


class DashboardOut(BaseModel):
    role: str
    generated_at: datetime
    metrics: dict[str, int] = Field(default_factory=dict)
    upcoming_reservations: list[ReservationOut] = Field(default_factory=list)
    open_maintenance: list[MaintenanceOut] = Field(default_factory=list)
    waiting_packages: list[PackageOut] = Field(default_factory=list)
    recent_notices: list[NoticeOut] = Field(default_factory=list)
    unread_notifications: int = 0
