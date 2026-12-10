"""Resident accounts, profiles and unit links."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.api.deps import get_client_ip, require_admin
from app.core.errors import ApiError
from app.core.security import hash_password
from app.db.models import Block, ResidentProfile, Unit, UnitResident, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.users import (
    AdminPasswordReset,
    ResidentCreate,
    ResidentOut,
    ResidentUnitInput,
    ResidentUnitOut,
    ResidentUpdate,
)
from app.services.audit import record_audit
from app.services.serializers import serialize_resident

router = APIRouter(prefix="/residents", tags=["residents"])


def _resident_query():
    return select(User).options(
        joinedload(User.resident_profile)
        .selectinload(ResidentProfile.unit_links)
        .joinedload(UnitResident.unit)
        .joinedload(Unit.block)
    )


def _block_name_subquery():
    """Primary block of a resident, used for the default block-then-name order."""
    return (
        select(Block.name)
        .select_from(UnitResident)
        .join(Unit, Unit.id == UnitResident.unit_id)
        .join(Block, Block.id == Unit.block_id)
        .join(ResidentProfile, ResidentProfile.id == UnitResident.resident_id)
        .where(
            ResidentProfile.user_id == User.id,
            UnitResident.moved_out_at.is_(None),
        )
        .order_by(UnitResident.is_primary.desc(), func.length(Unit.number).asc(), Unit.number.asc())
        .limit(1)
        .correlate(User)
        .scalar_subquery()
    )


def _get_resident(db: Session, resident_id: str) -> User:
    resident = db.scalar(
        _resident_query().where(User.id == resident_id, User.role == "RESIDENT")
    )
    if resident is None:
        raise ApiError(404, "resident_not_found", "Morador não encontrado.")
    return resident


def _validate_unit(db: Session, unit_id: str) -> Unit:
    unit = db.get(Unit, unit_id)
    if unit is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")
    return unit


def _add_link(db: Session, profile: ResidentProfile, data: ResidentUnitInput) -> UnitResident:
    unit = _validate_unit(db, data.unit_id)
    duplicate = next(
        (link for link in profile.unit_links if link.unit_id == unit.id and link.moved_out_at is None),
        None,
    )
    if duplicate is not None:
        raise ApiError(409, "resident_already_linked", "O morador já está vinculado a esta unidade.")

    # The server owns primary/entry data. The first active link becomes primary.
    has_primary = any(
        link.moved_out_at is None and link.is_primary for link in profile.unit_links
    )
    link = UnitResident(
        unit_id=unit.id,
        resident_id=profile.id,
        relation=str(data.relation),
        is_primary=not has_primary,
        moved_in_at=datetime.now(timezone.utc),
    )
    db.add(link)
    profile.unit_links.append(link)
    return link


def _serialize_link(link: UnitResident) -> ResidentUnitOut:
    return ResidentUnitOut(
        id=link.id,
        unit_id=link.unit_id,
        unit_number=link.unit.number,
        block_name=link.unit.block.name,
        relation=link.relation,
        is_primary=link.is_primary,
        moved_in_at=link.moved_in_at,
        moved_out_at=link.moved_out_at,
    )


@router.get("", response_model=Page[ResidentOut])
def list_residents(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    block_id: str | None = Query(default=None),
    unit_id: str | None = Query(default=None),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> Page[ResidentOut]:
    filters = [User.role == "RESIDENT"]
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            or_(
                func.lower(User.name).like(needle),
                func.lower(User.email).like(needle),
                User.resident_profile.has(ResidentProfile.cpf.like(f"%{needle.strip('%')}%")),
            )
        )
    if status:
        filters.append(User.status == status)
    if block_id:
        block_units = select(Unit.id).where(Unit.block_id == block_id)
        filters.append(
            User.resident_profile.has(
                ResidentProfile.unit_links.any(
                    and_(
                        UnitResident.unit_id.in_(block_units),
                        UnitResident.moved_out_at.is_(None),
                    )
                )
            )
        )
    if unit_id:
        filters.append(
            User.resident_profile.has(
                ResidentProfile.unit_links.any(
                    and_(
                        UnitResident.unit_id == unit_id,
                        UnitResident.moved_out_at.is_(None),
                    )
                )
            )
        )

    total = int(db.scalar(select(func.count()).select_from(User).where(*filters)) or 0)
    block_name = _block_name_subquery()
    rows = (
        db.scalars(
            _resident_query()
            .where(*filters)
            .order_by(
                block_name.is_(None),
                block_name.asc(),
                func.lower(User.name).asc(),
            )
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_resident(row) for row in rows], total=total, page=page, page_size=page_size)


@router.get("/{resident_id}", response_model=ResidentOut)
def get_resident(
    resident_id: str,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ResidentOut:
    return serialize_resident(_get_resident(db, resident_id))


@router.post("", response_model=ResidentOut, status_code=201)
def create_resident(
    payload: ResidentCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ResidentOut:
    email = payload.email.lower().strip()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise ApiError(409, "email_in_use", "Já existe uma conta com este e-mail.")
    if db.scalar(select(ResidentProfile.id).where(ResidentProfile.cpf == payload.cpf)):
        raise ApiError(409, "cpf_in_use", "Já existe um morador com este CPF.")

    user = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(payload.password),
        role="RESIDENT",
        status="ACTIVE",
    )
    user.resident_profile = ResidentProfile(cpf=payload.cpf, phone=payload.phone)
    db.add(user)
    db.flush()

    profile = user.resident_profile
    assert profile is not None
    for unit_input in payload.units:
        _add_link(db, profile, unit_input)

    record_audit(
        db,
        actor=actor,
        action="resident.created",
        entity="user",
        entity_id=user.id,
        details={"email": email},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_resident(_get_resident(db, user.id))


@router.patch("/{resident_id}", response_model=ResidentOut)
def update_resident(
    resident_id: str,
    payload: ResidentUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ResidentOut:
    resident = _get_resident(db, resident_id)
    profile = resident.resident_profile
    data = payload.model_dump(exclude_unset=True)

    if "email" in data and data["email"]:
        email = str(data["email"]).lower().strip()
        existing = db.scalar(
            select(User.id).where(func.lower(User.email) == email, User.id != resident.id)
        )
        if existing:
            raise ApiError(409, "email_in_use", "Já existe uma conta com este e-mail.")
        data["email"] = email

    if "cpf" in data and data["cpf"] and profile is not None:
        existing = db.scalar(
            select(ResidentProfile.id).where(
                ResidentProfile.cpf == data["cpf"], ResidentProfile.id != profile.id
            )
        )
        if existing:
            raise ApiError(409, "cpf_in_use", "Já existe um morador com este CPF.")

    for field in ("name", "email", "status"):
        if field in data:
            setattr(resident, field, data[field])
    if profile is not None:
        for field in ("cpf", "phone"):
            if field in data:
                setattr(profile, field, data[field])

    record_audit(
        db,
        actor=actor,
        action="resident.updated",
        entity="user",
        entity_id=resident.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_resident(_get_resident(db, resident.id))


@router.post("/{resident_id}/units", response_model=ResidentUnitOut, status_code=201)
def link_unit(
    resident_id: str,
    payload: ResidentUnitInput,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ResidentUnitOut:
    resident = _get_resident(db, resident_id)
    profile = resident.resident_profile
    assert profile is not None
    link = _add_link(db, profile, payload)
    record_audit(
        db,
        actor=actor,
        action="resident.unit_linked",
        entity="unit_resident",
        entity_id=link.id,
        details={"unit_id": payload.unit_id},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(link)
    return _serialize_link(link)


@router.post("/{resident_id}/units/{unit_id}/primary", response_model=ResidentUnitOut)
def set_primary_unit(
    resident_id: str,
    unit_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> ResidentUnitOut:
    links = (
        db.scalars(
            select(UnitResident)
            .options(joinedload(UnitResident.unit).joinedload(Unit.block))
            .where(
                UnitResident.resident.has(user_id=resident_id),
                UnitResident.moved_out_at.is_(None),
            )
        )
        .unique()
        .all()
    )
    link = next((item for item in links if item.unit_id == unit_id), None)
    if link is None:
        raise ApiError(404, "link_not_found", "Vínculo ativo não encontrado.")

    # Clear every primary first so the per-resident unique index never sees two.
    for item in links:
        item.is_primary = False
    db.flush()
    link.is_primary = True

    record_audit(
        db,
        actor=actor,
        action="resident.unit_primary",
        entity="unit_resident",
        entity_id=link.id,
        details={"unit_id": unit_id},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(link)
    return _serialize_link(link)


@router.delete("/{resident_id}/units/{unit_id}", response_model=MessageResponse)
def unlink_unit(
    resident_id: str,
    unit_id: str,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    link = db.scalar(
        select(UnitResident).where(
            UnitResident.resident.has(user_id=resident_id),
            UnitResident.unit_id == unit_id,
            UnitResident.moved_out_at.is_(None),
        )
    )
    if link is None:
        raise ApiError(404, "link_not_found", "Vínculo ativo não encontrado.")
    was_primary = link.is_primary
    link.moved_out_at = datetime.now(timezone.utc)
    link.is_primary = False
    db.flush()

    if was_primary:
        # Keep a primary link so reservations and vehicles can derive a unit.
        replacement = db.scalar(
            select(UnitResident)
            .where(
                UnitResident.resident.has(user_id=resident_id),
                UnitResident.moved_out_at.is_(None),
            )
            .order_by(UnitResident.moved_in_at.asc())
            .limit(1)
        )
        if replacement is not None:
            replacement.is_primary = True

    record_audit(
        db,
        actor=actor,
        action="resident.unit_unlinked",
        entity="unit_resident",
        entity_id=link.id,
        details={"unit_id": unit_id},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Vínculo encerrado.")


@router.post("/{resident_id}/reset-password", response_model=MessageResponse)
def reset_resident_password(
    resident_id: str,
    payload: AdminPasswordReset,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    resident = _get_resident(db, resident_id)
    resident.password_hash = hash_password(payload.new_password)
    resident.token_version += 1
    record_audit(
        db,
        actor=actor,
        action="resident.password_reset",
        entity="user",
        entity_id=resident.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Senha redefinida. O morador deve entrar novamente.")
