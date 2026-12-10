"""Vehicle registry scoped by unit."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, get_current_user
from app.core.enums import Role
from app.core.errors import ApiError
from app.db.models import Unit, UnitResident, User, Vehicle
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.operations import VehicleCreate, VehicleOut, VehicleUpdate
from app.services.audit import record_audit
from app.services.resident_units import resident_primary_unit
from app.services.serializers import serialize_vehicle

router = APIRouter(prefix="/vehicles", tags=["vehicles"])


def _query():
    return select(Vehicle).options(joinedload(Vehicle.unit).joinedload(Unit.block))


def _get_vehicle(db: Session, vehicle_id: str) -> Vehicle:
    vehicle = db.scalar(_query().where(Vehicle.id == vehicle_id))
    if vehicle is None:
        raise ApiError(404, "vehicle_not_found", "Veículo não encontrado.")
    return vehicle


def _resident_can_use_unit(db: Session, user: User, unit_id: str) -> bool:
    return (
        db.scalar(
            select(UnitResident.id).where(
                UnitResident.unit_id == unit_id,
                UnitResident.moved_out_at.is_(None),
                UnitResident.resident.has(user_id=user.id),
            )
        )
        is not None
    )


def _staff_resident_unit(db: Session, resident_id: str):
    target = db.get(User, resident_id)
    if target is None or target.role != Role.RESIDENT:
        raise ApiError(422, "invalid_resident", "Selecione um morador válido.")
    unit = resident_primary_unit(db, target.id)
    if unit.status != "ACTIVE":
        raise ApiError(404, "unit_not_found", "Unidade não encontrada ou inativa.")
    return unit


@router.get("", response_model=Page[VehicleOut])
def list_vehicles(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    unit_id: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[VehicleOut]:
    filters = []
    if user.role == Role.RESIDENT:
        # A resident sees only vehicles parked in a unit they currently occupy.
        filters.append(
            Vehicle.unit_id.in_(
                select(UnitResident.unit_id).where(
                    UnitResident.moved_out_at.is_(None),
                    UnitResident.resident.has(user_id=user.id),
                )
            )
        )
    elif unit_id:
        filters.append(Vehicle.unit_id == unit_id)
    if search:
        needle = f"%{search.strip().upper()}%"
        filters.append(
            Vehicle.plate.like(needle)
            | func.upper(func.coalesce(Vehicle.brand, "")).like(needle)
            | func.upper(func.coalesce(Vehicle.model, "")).like(needle)
        )

    total = int(db.scalar(select(func.count()).select_from(Vehicle).where(*filters)) or 0)
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(Vehicle.plate.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_vehicle(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=VehicleOut, status_code=201)
def create_vehicle(
    payload: VehicleCreate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VehicleOut:
    if user.role == Role.RESIDENT:
        unit = resident_primary_unit(db, user.id)
        if unit.status != "ACTIVE":
            raise ApiError(404, "unit_not_found", "Unidade não encontrada ou inativa.")
    else:
        if not payload.resident_user_id:
            raise ApiError(422, "invalid_resident", "Selecione o morador responsável.")
        unit = _staff_resident_unit(db, payload.resident_user_id)
    vehicle = Vehicle(
        plate=payload.plate,
        brand=payload.brand,
        model=payload.model,
        color=payload.color,
        unit_id=unit.id,
    )
    db.add(vehicle)
    try:
        db.flush()
        record_audit(
            db,
            actor=user,
            action="vehicle.created",
            entity="vehicle",
            entity_id=vehicle.id,
            details={"plate": vehicle.plate},
            ip_address=get_client_ip(request),
        )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "vehicle_exists", "Esta placa já está cadastrada nesta unidade.") from None
    return serialize_vehicle(_get_vehicle(db, vehicle.id))


@router.patch("/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(
    vehicle_id: str,
    payload: VehicleUpdate,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VehicleOut:
    vehicle = _get_vehicle(db, vehicle_id)
    if user.role == Role.RESIDENT and not _resident_can_use_unit(db, user, vehicle.unit_id):
        raise ApiError(403, "forbidden", "Você só pode editar veículos de suas unidades.")

    data = payload.model_dump(exclude_unset=True)
    resident_user_id = data.pop("resident_user_id", None)
    if resident_user_id:
        if user.role == Role.RESIDENT:
            raise ApiError(403, "forbidden", "Você não pode transferir o veículo para outro morador.")
        vehicle.unit_id = _staff_resident_unit(db, resident_user_id).id
    for field, value in data.items():
        setattr(vehicle, field, value)

    record_audit(
        db,
        actor=user,
        action="vehicle.updated",
        entity="vehicle",
        entity_id=vehicle.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "vehicle_exists", "Esta placa já está cadastrada nesta unidade.") from None
    return serialize_vehicle(_get_vehicle(db, vehicle.id))


@router.delete("/{vehicle_id}", response_model=MessageResponse)
def delete_vehicle(
    vehicle_id: str,
    request: Request,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    vehicle = _get_vehicle(db, vehicle_id)
    if user.role == Role.RESIDENT and not _resident_can_use_unit(db, user, vehicle.unit_id):
        raise ApiError(403, "forbidden", "Você só pode remover veículos de suas unidades.")
    record_audit(
        db,
        actor=user,
        action="vehicle.deleted",
        entity="vehicle",
        entity_id=vehicle.id,
        details={"plate": vehicle.plate},
        ip_address=get_client_ip(request),
    )
    db.delete(vehicle)
    db.commit()
    return MessageResponse(message="Veículo removido.")
