"""Role helpers shared by route dependencies and services."""

from __future__ import annotations

from app.core.enums import ADMIN_ROLES, Role
from app.db.models import User


def is_admin(user: User) -> bool:
    return user.role in ADMIN_ROLES


def is_super_admin(user: User) -> bool:
    return user.role == Role.SUPER_ADMIN


def is_porter(user: User) -> bool:
    return user.role == Role.PORTER


def is_resident(user: User) -> bool:
    return user.role == Role.RESIDENT
