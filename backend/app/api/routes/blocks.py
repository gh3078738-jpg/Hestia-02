"""Block management."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.api.deps import get_client_ip, require_admin, require_staff
from app.core.errors import ApiError
from app.db.models import Block, Unit, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.property import BlockCreate, BlockOut, BlockUpdate
from app.services.audit import record_audit

router = APIRouter(prefix="/blocks", tags=["blocks"])


def _serialize(block: Block) -> BlockOut:
    return BlockOut(
        id=block.id,
        name=block.name,
        address=block.address,
        description=block.description,
        status=block.status,
        units_count=len(block.units) if block.units is not None else 0,
        created_at=block.created_at,
    )


def _get_block(db: Session, block_id: str) -> Block:
    block = db.scalar(
        select(Block).options(selectinload(Block.units)).where(Block.id == block_id)
    )
    if block is None:
        raise ApiError(404, "block_not_found", "Bloco não encontrado.")
    return block


@router.get("", response_model=Page[BlockOut])
def list_blocks(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[BlockOut]:
    filters = []
    if search:
        filters.append(func.lower(Block.name).like(f"%{search.strip().lower()}%"))
    if status:
        filters.append(Block.status == status)

    total = int(db.scalar(select(func.count()).select_from(Block).where(*filters)) or 0)
    rows = (
        db.scalars(
            select(Block)
            .options(selectinload(Block.units))
            .where(*filters)
            .order_by(Block.name.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[_serialize(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=BlockOut, status_code=201)
def create_block(
    payload: BlockCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BlockOut:
    if db.scalar(select(Block.id).where(func.lower(Block.name) == payload.name.lower())):
        raise ApiError(409, "block_exists", "Já existe um bloco com este nome.")
    block = Block(name=payload.name, address=payload.address, description=payload.description)
    db.add(block)
    try:
        db.flush()
        record_audit(
            db,
            actor=actor,
            action="block.created",
            entity="block",
            entity_id=block.id,
            ip_address=get_client_ip(request),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "block_exists", "Já existe um bloco com este nome.") from None
    return _serialize(_get_block(db, block.id))


@router.patch("/{block_id}", response_model=BlockOut)
def update_block(
    block_id: str,
    payload: BlockUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> BlockOut:
    block = _get_block(db, block_id)
    data = payload.model_dump(exclude_unset=True)
    if "name" in data and data["name"]:
        duplicate = db.scalar(
            select(Block.id).where(
                func.lower(Block.name) == str(data["name"]).lower(), Block.id != block.id
            )
        )
        if duplicate:
            raise ApiError(409, "block_exists", "Já existe um bloco com este nome.")
    for field, value in data.items():
        setattr(block, field, value)
    record_audit(
        db,
        actor=actor,
        action="block.updated",
        entity="block",
        entity_id=block.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return _serialize(_get_block(db, block.id))


@router.delete("/{block_id}", response_model=MessageResponse)
def delete_block(
    block_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    block = _get_block(db, block_id)
    if block.units:
        raise ApiError(
            409,
            "block_has_units",
            "Remova ou mova as unidades antes de excluir este bloco.",
        )
    record_audit(
        db,
        actor=actor,
        action="block.deleted",
        entity="block",
        entity_id=block.id,
        ip_address=get_client_ip(request),
    )
    db.delete(block)
    db.commit()
    return MessageResponse(message="Bloco excluído.")
