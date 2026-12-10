"""Per-user notifications."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import and_, func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, get_current_user, require_admin
from app.core.errors import ApiError
from app.db.models import Notification, NotificationRead, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.communication import NotificationCreate, NotificationOut
from app.services.audit import record_audit
from app.services.dashboard import notification_visibility, unread_notifications_count
from app.services.serializers import serialize_notification

router = APIRouter(prefix="/notifications", tags=["notifications"])


def _read_join(user: User):
    return and_(NotificationRead.notification_id == Notification.id, NotificationRead.user_id == user.id)


@router.get("", response_model=Page[NotificationOut])
def list_notifications(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    unread_only: bool = Query(default=False),
    include_dismissed: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[NotificationOut]:
    visibility = notification_visibility(user)
    filters = [visibility]
    if not include_dismissed:
        filters.append(NotificationRead.dismissed_at.is_(None))
    if unread_only:
        filters.append(NotificationRead.read_at.is_(None))

    base = (
        select(Notification, NotificationRead)
        .outerjoin(NotificationRead, _read_join(user))
        .options(joinedload(Notification.created_by))
        .where(*filters)
    )
    total = int(
        db.scalar(
            select(func.count())
            .select_from(Notification)
            .outerjoin(NotificationRead, _read_join(user))
            .where(*filters)
        )
        or 0
    )
    rows = db.execute(
        base.order_by(Notification.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    items = [serialize_notification(notification, read) for notification, read in rows]
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/unread-count")
def unread_count(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, int]:
    return {"count": unread_notifications_count(db, user)}


def _visible_notification(db: Session, user: User, notification_id: str) -> Notification:
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id, notification_visibility(user)
        )
    )
    if notification is None:
        raise ApiError(404, "notification_not_found", "Notificação não encontrada.")
    return notification


def _read_row(db: Session, user: User, notification_id: str) -> NotificationRead:
    read = db.get(NotificationRead, (notification_id, user.id))
    if read is None:
        read = NotificationRead(notification_id=notification_id, user_id=user.id)
        db.add(read)
    return read


@router.post("/{notification_id}/read", response_model=NotificationOut)
def mark_read(
    notification_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    notification = _visible_notification(db, user, notification_id)
    read = _read_row(db, user, notification_id)
    read.read_at = read.read_at or datetime.now(timezone.utc)
    db.commit()
    return serialize_notification(notification, read)


@router.post("/{notification_id}/dismiss", response_model=NotificationOut)
def dismiss(
    notification_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> NotificationOut:
    notification = _visible_notification(db, user, notification_id)
    read = _read_row(db, user, notification_id)
    now = datetime.now(timezone.utc)
    read.read_at = read.read_at or now
    read.dismissed_at = now
    db.commit()
    return serialize_notification(notification, read)


@router.post("", response_model=NotificationOut, status_code=201)
def create_notification(
    payload: NotificationCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> NotificationOut:
    recipient_id = payload.recipient_id
    if payload.audience == "USER":
        recipient = db.get(User, recipient_id) if recipient_id else None
        if recipient is None or recipient.status != "ACTIVE":
            raise ApiError(404, "recipient_not_found", "Destinatário não encontrado ou inativo.")
    else:
        recipient_id = None

    notification = Notification(
        title=payload.title,
        body=payload.body,
        audience=str(payload.audience),
        recipient_id=recipient_id,
        created_by_id=actor.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(notification)
    db.flush()
    record_audit(
        db,
        actor=actor,
        action="notification.created",
        entity="notification",
        entity_id=notification.id,
        details={"audience": notification.audience},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(notification)
    return serialize_notification(notification)


@router.delete("/{notification_id}", response_model=MessageResponse)
def delete_notification(
    notification_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    notification = db.get(Notification, notification_id)
    if notification is None:
        raise ApiError(404, "notification_not_found", "Notificação não encontrada.")
    record_audit(
        db,
        actor=actor,
        action="notification.deleted",
        entity="notification",
        entity_id=notification.id,
        ip_address=get_client_ip(request),
    )
    db.delete(notification)
    db.commit()
    return MessageResponse(message="Notificação removida.")
