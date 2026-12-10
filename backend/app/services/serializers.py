"""Model → API serializers.

Keeping serialization in one module guarantees the same field names and
formatting (unit labels, time strings, read state) across every endpoint.
"""

from __future__ import annotations

from app.core.validation import iso_utc, minutes_to_time
from app.db.models import (
    Employee,
    MaintenanceRequest,
    Notice,
    Notification,
    NotificationRead,
    PackageDelivery,
    Reservation,
    ResidentProfile,
    Unit,
    User,
    Vehicle,
    VisitorAccess,
)
from app.schemas.auth import ResidentUnitSummary, SessionUser
from app.schemas.communication import NoticeOut, NotificationOut
from app.schemas.operations import (
    MaintenanceOut,
    PackageOut,
    ReservationOut,
    VehicleOut,
    VisitorOut,
)
from app.schemas.users import EmployeeOut, ResidentOut, UserOut


def unit_label(unit: Unit | None) -> str:
    if unit is None:
        return "—"
    block = unit.block.name if unit.block is not None else "Sem bloco"
    return f"{block} · {unit.number}"


def active_links(resident: ResidentProfile):
    return [link for link in resident.unit_links if link.moved_out_at is None]


def resident_units(resident: ResidentProfile | None) -> list[ResidentUnitSummary]:
    if resident is None:
        return []
    return [
        ResidentUnitSummary(
            id=link.unit_id,
            number=link.unit.number,
            block_name=link.unit.block.name,
            relation=link.relation,
            is_primary=link.is_primary,
        )
        for link in active_links(resident)
    ]


def serialize_user(user: User) -> UserOut:
    return UserOut(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        status=user.status,
        created_at=user.created_at,
        last_login_at=user.last_login_at,
    )


def serialize_session_user(user: User) -> SessionUser:
    resident = user.resident_profile if user.role == "RESIDENT" else None
    return SessionUser(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        status=user.status,
        units=resident_units(resident),
    )


def serialize_resident(user: User) -> ResidentOut:
    profile = user.resident_profile
    return ResidentOut(
        id=user.id,
        user_id=user.id,
        name=user.name,
        email=user.email,
        cpf=profile.cpf if profile else None,
        phone=profile.phone if profile else None,
        status=user.status,
        units=resident_units(profile),
        created_at=user.created_at,
    )


def serialize_employee(employee: Employee) -> EmployeeOut:
    return EmployeeOut(
        id=employee.id,
        user_id=employee.user_id,
        name=employee.name,
        email=employee.user.email if employee.user else None,
        position=employee.position,
        phone=employee.phone,
        status=employee.status,
        created_at=employee.created_at,
    )


def serialize_reservation(reservation: Reservation) -> ReservationOut:
    return ReservationOut(
        id=reservation.id,
        space_id=reservation.space_id,
        space_name=reservation.space.name,
        unit_id=reservation.unit_id,
        unit_label=unit_label(reservation.unit),
        resident_user_id=reservation.resident_user_id,
        resident_name=reservation.resident.name,
        date=reservation.date,
        start=minutes_to_time(reservation.start_minute),
        end=minutes_to_time(reservation.end_minute),
        status=reservation.status,
        notes=reservation.notes,
        created_at=reservation.created_at,
    )


def serialize_visitor(visitor: VisitorAccess) -> VisitorOut:
    return VisitorOut(
        id=visitor.id,
        name=visitor.name,
        kind=visitor.kind,
        unit_id=visitor.unit_id,
        unit_label=unit_label(visitor.unit) if visitor.unit else None,
        entry_at=visitor.entry_at,
        exit_at=visitor.exit_at,
        status=visitor.status,
    )


def serialize_package(package: PackageDelivery) -> PackageOut:
    return PackageOut(
        id=package.id,
        description=package.description,
        unit_id=package.unit_id,
        unit_label=unit_label(package.unit),
        recipient=package.recipient,
        received_at=package.received_at,
        picked_up_at=package.picked_up_at,
        status=package.status,
    )


def serialize_maintenance(request: MaintenanceRequest) -> MaintenanceOut:
    return MaintenanceOut(
        id=request.id,
        title=request.title,
        description=request.description,
        unit_id=request.unit_id,
        unit_label=unit_label(request.unit) if request.unit else None,
        unit_block_id=request.unit.block_id if request.unit else None,
        location=request.location,
        status=request.status,
        opened_at=request.opened_at,
        closed_at=request.closed_at,
    )


def serialize_vehicle(vehicle: Vehicle) -> VehicleOut:
    return VehicleOut(
        id=vehicle.id,
        plate=vehicle.plate,
        brand=vehicle.brand,
        model=vehicle.model,
        color=vehicle.color,
        unit_id=vehicle.unit_id,
        unit_label=unit_label(vehicle.unit),
        created_at=vehicle.created_at,
    )


def serialize_notice(notice: Notice) -> NoticeOut:
    return NoticeOut(
        id=notice.id,
        title=notice.title,
        body=notice.body,
        category=notice.category,
        status=notice.status,
        published_at=notice.published_at,
        author_id=notice.author_id,
        author_name=notice.author.name if notice.author else "Sistema",
        created_at=notice.created_at,
    )


def serialize_notification(
    notification: Notification, read: NotificationRead | None = None
) -> NotificationOut:
    return NotificationOut(
        id=notification.id,
        title=notification.title,
        body=notification.body,
        audience=notification.audience,
        recipient_id=notification.recipient_id,
        created_by_name=notification.created_by.name if notification.created_by else "Sistema",
        created_at=notification.created_at,
        read_at=read.read_at if read else None,
        dismissed_at=read.dismissed_at if read else None,
    )


def serialize_audit_time(value) -> str | None:
    return iso_utc(value)
