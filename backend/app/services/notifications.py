"""Helpers that queue in-app notifications for operational events."""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import Notification, ResidentProfile, UnitResident, User

MAX_TITLE_LENGTH = 200


def notify(
    db: Session,
    *,
    title: str,
    body: str,
    created_by_id: str,
    audience: str = "ALL",
    recipient_id: str | None = None,
) -> Notification:
    """Queue one notification on the caller's transaction."""
    notification = Notification(
        title=title.strip()[:MAX_TITLE_LENGTH],
        body=body.strip(),
        audience=audience,
        recipient_id=recipient_id if audience == "USER" else None,
        created_by_id=created_by_id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(notification)
    return notification


def notify_staff(
    db: Session,
    *,
    title: str,
    body: str,
    created_by_id: str,
) -> list[Notification]:
    """Notify both administrators and porters (roles are disjoint)."""
    return [
        notify(db, title=title, body=body, audience=audience, created_by_id=created_by_id)
        for audience in ("ADMINS", "PORTERS")
    ]


def notify_unit_residents(
    db: Session,
    *,
    unit_id: str,
    title: str,
    body: str,
    created_by_id: str,
) -> list[Notification]:
    """Notify every active resident linked to a unit."""
    recipient_ids = db.scalars(
        select(User.id)
        .join(ResidentProfile, ResidentProfile.user_id == User.id)
        .join(UnitResident, UnitResident.resident_id == ResidentProfile.id)
        .where(
            UnitResident.unit_id == unit_id,
            UnitResident.moved_out_at.is_(None),
            User.status == "ACTIVE",
        )
        .distinct()
        .order_by(User.id)
    ).all()
    return [
        notify(
            db,
            title=title,
            body=body,
            audience="USER",
            recipient_id=recipient_id,
            created_by_id=created_by_id,
        )
        for recipient_id in recipient_ids
    ]
