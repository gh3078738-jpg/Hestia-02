"""Import every model so SQLAlchemy metadata and Alembic see the full schema."""

from app.db.models.audit import AppMeta, AuditLog
from app.db.models.communication import Notice, Notification, NotificationRead
from app.db.models.operations import (
    MaintenanceRequest,
    PackageDelivery,
    Reservation,
    Vehicle,
    VisitorAccess,
)
from app.db.models.property import Block, Space, Unit
from app.db.models.user import Employee, ResidentProfile, UnitResident, User

__all__ = [
    "AppMeta",
    "AuditLog",
    "Block",
    "Employee",
    "MaintenanceRequest",
    "Notice",
    "Notification",
    "NotificationRead",
    "PackageDelivery",
    "Reservation",
    "ResidentProfile",
    "Space",
    "Unit",
    "UnitResident",
    "User",
    "Vehicle",
    "VisitorAccess",
]
