"""Read-only audit trail (SUPER_ADMIN only)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import require_super_admin
from app.db.models import AuditLog, User
from app.db.session import get_db
from app.schemas.audit import AuditLogOut
from app.schemas.common import Page

router = APIRouter(prefix="/audit-logs", tags=["audit"])


@router.get("", response_model=Page[AuditLogOut])
def list_audit_logs(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    action: str | None = Query(default=None, max_length=80),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> Page[AuditLogOut]:
    filters = [AuditLog.action == action] if action else []
    total = int(db.scalar(select(func.count()).select_from(AuditLog).where(*filters)) or 0)
    rows = (
        db.scalars(
            select(AuditLog)
            .options(joinedload(AuditLog.actor))
            .where(*filters)
            .order_by(AuditLog.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    items = [
        AuditLogOut(
            id=row.id,
            actor_id=row.actor_id,
            actor_name=row.actor.name if row.actor else None,
            action=row.action,
            entity=row.entity,
            entity_id=row.entity_id,
            details=row.details,
            ip_address=row.ip_address,
            created_at=row.created_at,
        )
        for row in rows
    ]
    return Page(items=items, total=total, page=page, page_size=page_size)
