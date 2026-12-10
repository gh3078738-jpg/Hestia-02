"""Notices/announcements."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, get_current_user, require_admin
from app.core.enums import Role
from app.core.errors import ApiError
from app.db.models import Notice, Notification, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.communication import NoticeCreate, NoticeOut, NoticeUpdate
from app.services.audit import record_audit
from app.services.serializers import serialize_notice

router = APIRouter(prefix="/notices", tags=["notices"])


def _query():
    return select(Notice).options(joinedload(Notice.author))


def _get_notice(db: Session, notice_id: str) -> Notice:
    notice = db.scalar(_query().where(Notice.id == notice_id))
    if notice is None:
        raise ApiError(404, "notice_not_found", "Aviso não encontrado.")
    return notice


@router.get("", response_model=Page[NoticeOut])
def list_notices(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(DRAFT|PUBLISHED)$"),
    category: str | None = Query(default=None, max_length=80),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[NoticeOut]:
    filters = []
    if user.role == Role.RESIDENT:
        filters.append(Notice.status == "PUBLISHED")
    elif status:
        filters.append(Notice.status == status)
    if category:
        filters.append(Notice.category == category)
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            func.lower(Notice.title).like(needle) | func.lower(Notice.body).like(needle)
        )

    total = int(db.scalar(select(func.count()).select_from(Notice).where(*filters)) or 0)
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(Notice.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_notice(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=NoticeOut, status_code=201)
def create_notice(
    payload: NoticeCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> NoticeOut:
    now = datetime.now(timezone.utc)
    published = str(payload.status) == "PUBLISHED"
    notice = Notice(
        title=payload.title,
        body=payload.body,
        category=payload.category,
        status=str(payload.status),
        published_at=now if published else None,
        author_id=actor.id,
    )
    db.add(notice)
    db.flush()
    if published:
        # Publishing a notice is also a condominium-wide notification.
        db.add(
            Notification(
                title=notice.title,
                body=notice.body,
                audience="ALL",
                created_by_id=actor.id,
                created_at=now,
            )
        )
    record_audit(
        db,
        actor=actor,
        action="notice.created",
        entity="notice",
        entity_id=notice.id,
        details={"status": notice.status},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_notice(_get_notice(db, notice.id))


@router.patch("/{notice_id}", response_model=NoticeOut)
def update_notice(
    notice_id: str,
    payload: NoticeUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> NoticeOut:
    notice = _get_notice(db, notice_id)
    data = payload.model_dump(exclude_unset=True)

    first_publication = data.get("status") == "PUBLISHED" and notice.published_at is None
    now = datetime.now(timezone.utc)
    if first_publication:
        notice.published_at = now
    for field, value in data.items():
        setattr(notice, field, value)

    if first_publication:
        # Notification is sent only on the first publication, never on re-edits.
        db.add(
            Notification(
                title=notice.title,
                body=notice.body,
                audience="ALL",
                created_by_id=actor.id,
                created_at=now,
            )
        )

    record_audit(
        db,
        actor=actor,
        action="notice.updated",
        entity="notice",
        entity_id=notice.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_notice(_get_notice(db, notice.id))


@router.delete("/{notice_id}", response_model=MessageResponse)
def delete_notice(
    notice_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    notice = _get_notice(db, notice_id)
    record_audit(
        db,
        actor=actor,
        action="notice.deleted",
        entity="notice",
        entity_id=notice.id,
        details={"title": notice.title},
        ip_address=get_client_ip(request),
    )
    db.delete(notice)
    db.commit()
    return MessageResponse(message="Aviso excluído.")
