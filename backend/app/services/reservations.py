"""Reservation rules: availability, locking and cancellation.

Overlapping time ranges cannot be expressed as a database unique constraint, so
writes are serialized before the availability check. SQLite uses
`BEGIN IMMEDIATE` (one writer at a time); PostgreSQL uses an advisory lock.
"""

from __future__ import annotations

from contextlib import contextmanager
from datetime import date

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.core.enums import Role
from app.core.errors import ApiError
from app.core.validation import parse_time_to_minutes, today_in_sao_paulo
from app.db.models import Reservation, Space, User
from app.schemas.operations import ReservationCreate
from app.services.resident_units import resident_primary_unit


@contextmanager
def reservation_write_lock(db: Session, space_id: str, day: date):
    """Serialize reservation creation for one space/day."""
    if db.bind is not None and db.bind.dialect.name == "sqlite":
        # get_current_user already opened a read transaction; close it first.
        db.commit()
        db.execute(text("BEGIN IMMEDIATE"))
    elif db.bind is not None and db.bind.dialect.name == "postgresql":
        db.execute(
            text("SELECT pg_advisory_xact_lock(hashtext(:key))"),
            {"key": f"reservation:{space_id}:{day.isoformat()}"},
        )
    yield


def ensure_space_available(db: Session, space_id: str, day: date, start: int, end: int) -> None:
    conflict = db.scalar(
        select(Reservation.id).where(
            Reservation.space_id == space_id,
            Reservation.date == day,
            Reservation.status != "CANCELLED",
            Reservation.start_minute < end,
            Reservation.end_minute > start,
        )
    )
    if conflict is not None:
        raise ApiError(409, "reservation_conflict", "Este horário já está reservado para o espaço.")


def create_reservation(db: Session, user: User, payload: ReservationCreate) -> Reservation:
    space = db.get(Space, payload.space_id)
    if space is None or space.status != "ACTIVE":
        raise ApiError(404, "space_not_found", "Espaço não encontrado ou inativo.")

    if payload.date < today_in_sao_paulo():
        raise ApiError(422, "date_in_past", "Escolha uma data a partir de hoje.")

    if user.role == Role.RESIDENT:
        if payload.resident_user_id and payload.resident_user_id != user.id:
            raise ApiError(403, "forbidden", "Você só pode reservar em seu próprio nome.")
        resident_user_id = user.id
        status = "PENDING"
    else:
        if not payload.resident_user_id:
            raise ApiError(422, "invalid_resident", "Selecione o morador responsável.")
        resident_user_id = payload.resident_user_id
        target = db.get(User, resident_user_id)
        if target is None or target.role != Role.RESIDENT:
            raise ApiError(422, "invalid_resident", "Selecione um morador válido.")
        status = "CONFIRMED"

    # The unit always comes from the resident's active link; the client never
    # chooses it. This keeps reservations consistent with the resident roster.
    unit = resident_primary_unit(db, resident_user_id)
    if unit.status != "ACTIVE":
        raise ApiError(404, "unit_not_found", "Unidade não encontrada ou inativa.")

    start = parse_time_to_minutes(payload.start)
    end = parse_time_to_minutes(payload.end)

    with reservation_write_lock(db, payload.space_id, payload.date):
        ensure_space_available(db, payload.space_id, payload.date, start, end)
        reservation = Reservation(
            space_id=payload.space_id,
            unit_id=unit.id,
            resident_user_id=resident_user_id,
            date=payload.date,
            start_minute=start,
            end_minute=end,
            status=status,
            notes=payload.notes,
            created_by_id=user.id,
        )
        db.add(reservation)
        db.commit()
        db.refresh(reservation)
    return reservation


def cancel_reservation(db: Session, user: User, reservation: Reservation) -> Reservation:
    if reservation.status == "CANCELLED":
        raise ApiError(409, "already_cancelled", "Esta reserva já foi cancelada.")
    if user.role == Role.RESIDENT and reservation.resident_user_id != user.id:
        raise ApiError(403, "forbidden", "Você só pode cancelar suas próprias reservas.")
    reservation.status = "CANCELLED"
    db.commit()
    db.refresh(reservation)
    return reservation
