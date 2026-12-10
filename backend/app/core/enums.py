"""Domain enums shared by validation, services and response models.

The API always speaks these stable English codes. Portuguese labels are a
frontend concern, which keeps the contract predictable and testable.
"""

from __future__ import annotations

from enum import StrEnum


class Role(StrEnum):
    SUPER_ADMIN = "SUPER_ADMIN"
    ADMIN = "ADMIN"
    PORTER = "PORTER"
    RESIDENT = "RESIDENT"


class UserStatus(StrEnum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class UnitStatus(StrEnum):
    ACTIVE = "ACTIVE"
    INACTIVE = "INACTIVE"


class Occupancy(StrEnum):
    OCCUPIED = "OCCUPIED"
    AVAILABLE = "AVAILABLE"
    INACTIVE = "INACTIVE"


class ResidentRelation(StrEnum):
    OWNER = "OWNER"
    TENANT = "TENANT"
    DEPENDENT = "DEPENDENT"


class ReservationStatus(StrEnum):
    CONFIRMED = "CONFIRMED"
    PENDING = "PENDING"
    CANCELLED = "CANCELLED"


class VisitorStatus(StrEnum):
    IN_PROGRESS = "IN_PROGRESS"
    CLOSED = "CLOSED"


class VisitorKind(StrEnum):
    VISITOR = "VISITOR"
    SERVICE_PROVIDER = "SERVICE_PROVIDER"


class PackageStatus(StrEnum):
    WAITING = "WAITING"
    PICKED_UP = "PICKED_UP"


class MaintenanceStatus(StrEnum):
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    DONE = "DONE"


class NoticeStatus(StrEnum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"


class NotificationAudience(StrEnum):
    ALL = "ALL"
    RESIDENTS = "RESIDENTS"
    PORTERS = "PORTERS"
    ADMINS = "ADMINS"
    USER = "USER"


ADMIN_ROLES = {Role.ADMIN, Role.SUPER_ADMIN}
