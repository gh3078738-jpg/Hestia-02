"""Resolve the unit that represents a resident.

Reservations and vehicles no longer ask for a unit: the unit is derived from the
resident's active links. The primary link wins; when no link is primary yet, the
oldest active link is used. A resident without an active link is a clear error.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.errors import ApiError
from app.db.models import Unit, UnitResident


def resident_primary_unit(db: Session, resident_id: str) -> Unit:
    link = db.scalar(
        select(UnitResident)
        .options(joinedload(UnitResident.unit).joinedload(Unit.block))
        .where(
            UnitResident.resident.has(user_id=resident_id),
            UnitResident.moved_out_at.is_(None),
        )
        .order_by(UnitResident.is_primary.desc(), UnitResident.moved_in_at.asc())
        .limit(1)
    )
    if link is None or link.unit is None:
        raise ApiError(
            422,
            "resident_without_unit",
            "O morador não possui unidade ativa. Vincule uma unidade antes de continuar.",
        )
    return link.unit
