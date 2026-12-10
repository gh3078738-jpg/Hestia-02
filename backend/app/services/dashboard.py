"""Dashboard aggregation for each role."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.enums import Role
from app.core.validation import today_in_sao_paulo
from app.db.models import (
    Block,
    MaintenanceRequest,
    Notice,
    Notification,
    NotificationRead,
    PackageDelivery,
    Reservation,
    ResidentProfile,
    Space,
    Unit,
    User,
    VisitorAccess,
)
from app.schemas.dashboard import DashboardOut
from app.services.serializers import (
    serialize_maintenance,
    serialize_notice,
    serialize_package,
    serialize_reservation,
)


def notification_visibility(user: User):
    """SQL predicate matching notifications visible to one user."""
    audiences = ["ALL"]
    if user.role == Role.RESIDENT:
        audiences.append("RESIDENTS")
    if user.role == Role.PORTER:
        audiences.append("PORTERS")
    if user.role in (Role.ADMIN, Role.SUPER_ADMIN):
        audiences.append("ADMINS")
    return or_(
        Notification.audience.in_(audiences),
        (Notification.audience == "USER") & (Notification.recipient_id == user.id),
    )


def unread_notifications_count(db: Session, user: User) -> int:
    read_exists = (
        select(NotificationRead.notification_id)
        .where(
            NotificationRead.notification_id == Notification.id,
            NotificationRead.user_id == user.id,
            NotificationRead.read_at.is_not(None),
        )
        .exists()
    )
    return int(
        db.scalar(
            select(func.count())
            .select_from(Notification)
            .where(notification_visibility(user), ~read_exists)
        )
        or 0
    )


def build_dashboard(db: Session, user: User) -> DashboardOut:
    today = today_in_sao_paulo()
    metrics: dict[str, int] = {}

    if user.role in (Role.ADMIN, Role.SUPER_ADMIN):
        metrics["blocks"] = int(db.scalar(select(func.count()).select_from(Block)) or 0)
        metrics["units"] = int(db.scalar(select(func.count()).select_from(Unit)) or 0)
        metrics["residents"] = int(
            db.scalar(select(func.count()).select_from(ResidentProfile)) or 0
        )
        metrics["spaces"] = int(db.scalar(select(func.count()).select_from(Space)) or 0)

    if user.role in (Role.ADMIN, Role.SUPER_ADMIN, Role.PORTER):
        metrics["visitors_in_progress"] = int(
            db.scalar(
                select(func.count())
                .select_from(VisitorAccess)
                .where(VisitorAccess.status == "IN_PROGRESS")
            )
            or 0
        )
        metrics["packages_waiting"] = int(
            db.scalar(
                select(func.count())
                .select_from(PackageDelivery)
                .where(PackageDelivery.status == "WAITING")
            )
            or 0
        )
        metrics["maintenance_open"] = int(
            db.scalar(
                select(func.count())
                .select_from(MaintenanceRequest)
                .where(MaintenanceRequest.status != "DONE")
            )
            or 0
        )

    reservations_query = (
        select(Reservation)
        .options(
            joinedload(Reservation.space),
            joinedload(Reservation.unit).joinedload(Unit.block),
            joinedload(Reservation.resident),
        )
        .where(Reservation.date >= today, Reservation.status != "CANCELLED")
        .order_by(Reservation.date, Reservation.start_minute)
        .limit(6)
    )
    if user.role == Role.RESIDENT:
        reservations_query = reservations_query.where(Reservation.resident_user_id == user.id)

    reservations = [
        serialize_reservation(item)
        for item in db.scalars(reservations_query).unique().all()
    ]

    maintenance = []
    packages = []
    if user.role in (Role.ADMIN, Role.SUPER_ADMIN, Role.PORTER):
        maintenance = [
            serialize_maintenance(item)
            for item in db.scalars(
                select(MaintenanceRequest)
                .options(joinedload(MaintenanceRequest.unit).joinedload(Unit.block))
                .where(MaintenanceRequest.status != "DONE")
                .order_by(MaintenanceRequest.opened_at.desc())
                .limit(5)
            )
            .unique()
            .all()
        ]
        packages = [
            serialize_package(item)
            for item in db.scalars(
                select(PackageDelivery)
                .options(joinedload(PackageDelivery.unit).joinedload(Unit.block))
                .where(PackageDelivery.status == "WAITING")
                .order_by(PackageDelivery.received_at.asc())
                .limit(5)
            )
            .unique()
            .all()
        ]

    notices = [
        serialize_notice(item)
        for item in db.scalars(
            select(Notice)
            .options(joinedload(Notice.author))
            .where(Notice.status == "PUBLISHED")
            .order_by(Notice.published_at.desc())
            .limit(4)
        )
        .unique()
        .all()
    ]

    return DashboardOut(
        role=str(user.role),
        generated_at=datetime.now(timezone.utc),
        metrics=metrics,
        upcoming_reservations=reservations,
        open_maintenance=maintenance,
        waiting_packages=packages,
        recent_notices=notices,
        unread_notifications=unread_notifications_count(db, user),
    )
