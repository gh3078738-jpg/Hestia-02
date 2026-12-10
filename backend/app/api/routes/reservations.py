"""Reservation endpoints."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, get_current_user
from app.core.enums import Role
from app.core.errors import ApiError
from app.core.validation import minutes_to_time
from app.db.models import Reservation, Space, Unit, User
from app.db.session import get_db
from app.schemas.common import Page
from app.schemas.operations import ReservationCreate, ReservationOut, ReservationStatusUpdate
from app.services.audit import record_audit
from app.services.notifications import notify, notify_staff
from app.services.reservations import cancel_reservation, create_reservation
from app.services.serializers import serialize_reservation

router = APIRouter(prefix="/reservations", tags=["reservations"])


def _query():
    return select(Reservation).options(
        joinedload(Reservation.space),
        joinedload(Reservation.unit).joinedload(Unit.block),
        joinedload(Reservation.resident),
    )


def _get_reservation(db: Session, reservation_id: str) -> Reservation:
    reservation = db.scalar(_query().where(Reservation.id == reservation_id))
    if reservation is None:
        raise ApiError(404, "reservation_not_found", "Reserva não encontrada.")
    return reservation


def _summary(reservation: Reservation) -> str:
    """Human-readable space, date and time used in notification bodies."""
    start = minutes_to_time(reservation.start_minute)
    end = minutes_to_time(reservation.end_minute)
    day = reservation.date.strftime("%d/%m/%Y")
    return f"{reservation.space.name} em {day}, das {start} às {end}"


@router.get("", response_model=Page[ReservationOut])
def list_reservations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    space_id: str | None = Query(default=None),
    status: str | None = Query(default=None, pattern="^(CONFIRMED|PENDING|CANCELLED)$"),
    search: str | None = Query(default=None, max_length=120),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[ReservationOut]:
    filters = []
    if user.role == Role.RESIDENT:
        filters.append(Reservation.resident_user_id == user.id)
    if date_from:
        filters.append(Reservation.date >= date_from)
    if date_to:
        filters.append(Reservation.date <= date_to)
    if space_id:
        filters.append(Reservation.space_id == space_id)
    if status:
        filters.append(Reservation.status == status)
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            or_(
                Reservation.space.has(func.lower(Space.name).like(needle)),
                Reservation.resident.has(func.lower(User.name).like(needle)),
                Reservation.unit.has(func.lower(Unit.number).like(needle)),
            )
        )

    total = int(db.scalar(select(func.count()).select_from(Reservation).where(*filters)) or 0)
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(Reservation.date.desc(), Reservation.start_minute.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_reservation(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=ReservationOut, status_code=201)
def book(
    payload: ReservationCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReservationOut:
    reservation = create_reservation(db, user, payload)
    reservation = _get_reservation(db, reservation.id)
    summary = _summary(reservation)
    if reservation.status == "PENDING":
        notify_staff(
            db,
            title="Nova reserva aguardando aprovação",
            body=f"{user.name} solicitou {summary}.",
            created_by_id=user.id,
        )
    else:
        notify(
            db,
            title="Reserva confirmada",
            body=f"Sua reserva de {summary} foi confirmada.",
            audience="USER",
            recipient_id=reservation.resident_user_id,
            created_by_id=user.id,
        )
    record_audit(
        db,
        actor=user,
        action="reservation.created",
        entity="reservation",
        entity_id=reservation.id,
        details={"space_id": payload.space_id, "date": payload.date.isoformat()},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_reservation(_get_reservation(db, reservation.id))


@router.patch("/{reservation_id}/status", response_model=ReservationOut)
def set_status(
    reservation_id: str,
    payload: ReservationStatusUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReservationOut:
    reservation = _get_reservation(db, reservation_id)
    previous_status = reservation.status

    if payload.status == "CANCELLED":
        cancel_reservation(db, user, reservation)
        action = "reservation.cancelled"
    else:
        if user.role == Role.RESIDENT:
            raise ApiError(403, "forbidden", "Moradores só podem cancelar reservas.")
        reservation.status = str(payload.status)
        action = "reservation.status_changed"

    current_status = reservation.status
    if (
        current_status in {"CONFIRMED", "CANCELLED"}
        and current_status != previous_status
        and user.id != reservation.resident_user_id
    ):
        verb = "confirmada" if current_status == "CONFIRMED" else "cancelada"
        notify(
            db,
            title=f"Reserva {verb}",
            body=f"Sua reserva de {_summary(reservation)} foi {verb}.",
            audience="USER",
            recipient_id=reservation.resident_user_id,
            created_by_id=user.id,
        )

    record_audit(
        db,
        actor=user,
        action=action,
        entity="reservation",
        entity_id=reservation.id,
        details={"status": str(payload.status)},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_reservation(_get_reservation(db, reservation.id))


@router.get("/{reservation_id}", response_model=ReservationOut)
def get_reservation(
    reservation_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ReservationOut:
    reservation = _get_reservation(db, reservation_id)
    if user.role == Role.RESIDENT and reservation.resident_user_id != user.id:
        raise ApiError(403, "forbidden", "Você só pode ver suas próprias reservas.")
    return serialize_reservation(reservation)
