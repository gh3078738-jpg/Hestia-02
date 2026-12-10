"""Unit management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_client_ip, require_admin, require_staff
from app.core.errors import ApiError
from app.db.models import Block, Unit, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.property import UnitCreate, UnitOut, UnitUpdate
from app.services.audit import record_audit

router = APIRouter(prefix="/units", tags=["units"])


def _active_residents(unit: Unit) -> int:
    return sum(1 for link in unit.resident_links if link.moved_out_at is None)


def _serialize(unit: Unit) -> UnitOut:
    residents = _active_residents(unit)
    if unit.status != "ACTIVE":
        occupancy = "INACTIVE"
    elif residents:
        occupancy = "OCCUPIED"
    else:
        occupancy = "AVAILABLE"
    return UnitOut(
        id=unit.id,
        number=unit.number,
        block_id=unit.block_id,
        block_name=unit.block.name,
        status=unit.status,
        residents_count=residents,
        occupancy=occupancy,
        created_at=unit.created_at,
    )


def _get_unit(db: Session, unit_id: str) -> Unit:
    unit = db.scalar(
        select(Unit)
        .options(joinedload(Unit.block), selectinload(Unit.resident_links))
        .where(Unit.id == unit_id)
    )
    if unit is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")
    return unit


@router.get("", response_model=Page[UnitOut])
def list_units(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    block_id: str | None = Query(default=None),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[UnitOut]:
    filters = []
    if search:
        filters.append(func.lower(Unit.number).like(f"%{search.strip().lower()}%"))
    if block_id:
        filters.append(Unit.block_id == block_id)
    if status:
        filters.append(Unit.status == status)

    total = int(db.scalar(select(func.count()).select_from(Unit).where(*filters)) or 0)
    block_name = select(Block.name).where(Block.id == Unit.block_id).correlate(Unit).scalar_subquery()
    rows = (
        db.scalars(
            select(Unit)
            .options(joinedload(Unit.block), selectinload(Unit.resident_links))
            .where(*filters)
            .order_by(
                block_name.asc(),
                func.length(Unit.number).asc(),
                Unit.number.asc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[_serialize(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=UnitOut, status_code=201)
def create_unit(
    payload: UnitCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UnitOut:
    block = db.get(Block, payload.block_id)
    if block is None:
        raise ApiError(404, "block_not_found", "Bloco não encontrado.")

    unit = Unit(block_id=block.id, number=payload.number)
    db.add(unit)
    try:
        db.flush()
        record_audit(
            db,
            actor=actor,
            action="unit.created",
            entity="unit",
            entity_id=unit.id,
            details={"block_id": block.id, "number": unit.number},
            ip_address=get_client_ip(request),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "unit_exists", "Já existe uma unidade com este número neste bloco.") from None
    return _serialize(_get_unit(db, unit.id))


@router.patch("/{unit_id}", response_model=UnitOut)
def update_unit(
    unit_id: str,
    payload: UnitUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UnitOut:
    unit = _get_unit(db, unit_id)
    data = payload.model_dump(exclude_unset=True)
    if "block_id" in data and data["block_id"] and db.get(Block, data["block_id"]) is None:
        raise ApiError(404, "block_not_found", "Bloco não encontrado.")
    for field, value in data.items():
        setattr(unit, field, value)
    record_audit(
        db,
        actor=actor,
        action="unit.updated",
        entity="unit",
        entity_id=unit.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "unit_exists", "Já existe uma unidade com este número neste bloco.") from None
    return _serialize(_get_unit(db, unit.id))


@router.delete("/{unit_id}", response_model=MessageResponse)
def deactivate_unit(
    unit_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Units are never hard-deleted: reservations and history reference them."""
    unit = _get_unit(db, unit_id)
    unit.status = "INACTIVE"
    record_audit(
        db,
        actor=actor,
        action="unit.deactivated",
        entity="unit",
        entity_id=unit.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Unidade inativada. O histórico foi preservado.")
