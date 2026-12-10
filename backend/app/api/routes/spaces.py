"""Shared-space management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, get_current_user, require_admin
from app.core.enums import Role
from app.core.errors import ApiError
from app.db.models import Space, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.property import SpaceCreate, SpaceOut, SpaceUpdate
from app.services.audit import record_audit

router = APIRouter(prefix="/spaces", tags=["spaces"])


def _get_space(db: Session, space_id: str) -> Space:
    space = db.get(Space, space_id)
    if space is None:
        raise ApiError(404, "space_not_found", "Espaço não encontrado.")
    return space


@router.get("", response_model=Page[SpaceOut])
def list_spaces(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[SpaceOut]:
    filters = []
    if user.role == Role.RESIDENT:
        # Residents only see bookable spaces.
        filters.append(Space.status == "ACTIVE")
    elif status:
        filters.append(Space.status == status)
    if search:
        filters.append(func.lower(Space.name).like(f"%{search.strip().lower()}%"))

    total = int(db.scalar(select(func.count()).select_from(Space).where(*filters)) or 0)
    rows = db.scalars(
        select(Space)
        .where(*filters)
        .order_by(Space.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(items=[SpaceOut.model_validate(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=SpaceOut, status_code=201)
def create_space(
    payload: SpaceCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SpaceOut:
    if db.scalar(select(Space.id).where(func.lower(Space.name) == payload.name.lower())):
        raise ApiError(409, "space_exists", "Já existe um espaço com este nome.")
    space = Space(
        name=payload.name,
        description=payload.description,
        capacity=payload.capacity,
        location=payload.location,
    )
    db.add(space)
    try:
        db.flush()
        record_audit(
            db,
            actor=actor,
            action="space.created",
            entity="space",
            entity_id=space.id,
            ip_address=get_client_ip(request),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "space_exists", "Já existe um espaço com este nome.") from None
    db.refresh(space)
    return SpaceOut.model_validate(space)


@router.patch("/{space_id}", response_model=SpaceOut)
def update_space(
    space_id: str,
    payload: SpaceUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> SpaceOut:
    space = _get_space(db, space_id)
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        duplicate = db.scalar(
            select(Space.id).where(
                func.lower(Space.name) == str(data["name"]).lower(), Space.id != space.id
            )
        )
        if duplicate:
            raise ApiError(409, "space_exists", "Já existe um espaço com este nome.")
    for field, value in data.items():
        setattr(space, field, value)
    record_audit(
        db,
        actor=actor,
        action="space.updated",
        entity="space",
        entity_id=space.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(space)
    return SpaceOut.model_validate(space)


@router.delete("/{space_id}", response_model=MessageResponse)
def deactivate_space(
    space_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    space = _get_space(db, space_id)
    space.status = "INACTIVE"
    record_audit(
        db,
        actor=actor,
        action="space.deactivated",
        entity="space",
        entity_id=space.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Espaço inativado. Reservas existentes foram preservadas.")
