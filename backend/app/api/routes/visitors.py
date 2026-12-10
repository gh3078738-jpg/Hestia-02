"""Visitor and service-provider access log (porter/admin)."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, require_staff
from app.core.errors import ApiError
from app.db.models import Unit, User, VisitorAccess
from app.db.session import get_db
from app.schemas.common import Page
from app.schemas.operations import VisitorCreate, VisitorOut, VisitorUpdate
from app.services.audit import record_audit
from app.services.serializers import serialize_visitor

router = APIRouter(prefix="/visitors", tags=["visitors"])


def _query():
    return select(VisitorAccess).options(joinedload(VisitorAccess.unit).joinedload(Unit.block))


def _get_visitor(db: Session, visitor_id: str) -> VisitorAccess:
    visitor = db.scalar(_query().where(VisitorAccess.id == visitor_id))
    if visitor is None:
        raise ApiError(404, "visitor_not_found", "Registro de visitante não encontrado.")
    return visitor


@router.get("", response_model=Page[VisitorOut])
def list_visitors(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(IN_PROGRESS|CLOSED)$"),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[VisitorOut]:
    filters = []
    if search:
        filters.append(func.lower(VisitorAccess.name).like(f"%{search.strip().lower()}%"))
    if status:
        filters.append(VisitorAccess.status == status)

    total = int(db.scalar(select(func.count()).select_from(VisitorAccess).where(*filters)) or 0)
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(VisitorAccess.entry_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_visitor(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=VisitorOut, status_code=201)
def create_visitor(
    payload: VisitorCreate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> VisitorOut:
    if payload.unit_id and db.get(Unit, payload.unit_id) is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")
    visitor = VisitorAccess(
        name=payload.name,
        kind=str(payload.kind),
        unit_id=payload.unit_id,
        entry_at=datetime.now(timezone.utc),
        status="IN_PROGRESS",
        created_by_id=actor.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(visitor)
    db.flush()
    record_audit(
        db,
        actor=actor,
        action="visitor.checked_in",
        entity="visitor_access",
        entity_id=visitor.id,
        details={"unit_id": payload.unit_id, "kind": str(payload.kind)},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_visitor(_get_visitor(db, visitor.id))


@router.patch("/{visitor_id}", response_model=VisitorOut)
def update_visitor(
    visitor_id: str,
    payload: VisitorUpdate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> VisitorOut:
    visitor = _get_visitor(db, visitor_id)
    if payload.exit_now:
        visitor.exit_at = datetime.now(timezone.utc)
        visitor.status = "CLOSED"
    elif payload.status:
        visitor.status = str(payload.status)
        if payload.status == "CLOSED" and visitor.exit_at is None:
            visitor.exit_at = datetime.now(timezone.utc)
    record_audit(
        db,
        actor=actor,
        action="visitor.updated",
        entity="visitor_access",
        entity_id=visitor.id,
        details={"status": visitor.status},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_visitor(_get_visitor(db, visitor.id))
