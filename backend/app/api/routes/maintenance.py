"""Maintenance requests workflow (porter/admin)."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, require_staff
from app.core.errors import ApiError
from app.db.models import MaintenanceRequest, Unit, User
from app.db.session import get_db
from app.schemas.common import Page
from app.schemas.operations import MaintenanceCreate, MaintenanceOut, MaintenanceUpdate
from app.services.audit import record_audit
from app.services.notifications import notify_unit_residents
from app.services.serializers import serialize_maintenance

router = APIRouter(prefix="/maintenance", tags=["maintenance"])


def _query():
    return select(MaintenanceRequest).options(
        joinedload(MaintenanceRequest.unit).joinedload(Unit.block)
    )


def _get_request(db: Session, request_id: str) -> MaintenanceRequest:
    item = db.scalar(_query().where(MaintenanceRequest.id == request_id))
    if item is None:
        raise ApiError(404, "maintenance_not_found", "Solicitação não encontrada.")
    return item


@router.get("", response_model=Page[MaintenanceOut])
def list_maintenance(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(OPEN|IN_PROGRESS|DONE)$"),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[MaintenanceOut]:
    filters = []
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            func.lower(MaintenanceRequest.title).like(needle)
            | func.lower(MaintenanceRequest.description).like(needle)
        )
    if status:
        filters.append(MaintenanceRequest.status == status)

    total = int(
        db.scalar(select(func.count()).select_from(MaintenanceRequest).where(*filters)) or 0
    )
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(MaintenanceRequest.opened_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_maintenance(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=MaintenanceOut, status_code=201)
def create_maintenance(
    payload: MaintenanceCreate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> MaintenanceOut:
    if payload.unit_id and db.get(Unit, payload.unit_id) is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")
    now = datetime.now(timezone.utc)
    item = MaintenanceRequest(
        title=payload.title,
        description=payload.description,
        unit_id=payload.unit_id,
        # Local only makes sense for common areas; units already identify the place.
        location=None if payload.unit_id else (payload.location or "").strip() or None,
        status="OPEN",
        opened_at=now,
        created_by_id=actor.id,
        updated_at=now,
    )
    db.add(item)
    db.flush()
    record_audit(
        db,
        actor=actor,
        action="maintenance.created",
        entity="maintenance_request",
        entity_id=item.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_maintenance(_get_request(db, item.id))


@router.patch("/{request_id}", response_model=MaintenanceOut)
def update_maintenance(
    request_id: str,
    payload: MaintenanceUpdate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> MaintenanceOut:
    item = _get_request(db, request_id)
    data = payload.model_dump(exclude_unset=True)
    if "unit_id" in data and data["unit_id"] and db.get(Unit, data["unit_id"]) is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")

    effective_unit_id = data.get("unit_id", item.unit_id)
    if effective_unit_id:
        data["location"] = None
    else:
        effective_location = data.get("location", item.location)
        if not (effective_location and str(effective_location).strip()):
            raise ApiError(
                422,
                "location_required",
                "Informe o local do problema para chamados sem unidade.",
            )
        data["location"] = str(effective_location).strip()

    previous_status = item.status
    for field, value in data.items():
        setattr(item, field, value)
    item.updated_at = datetime.now(timezone.utc)
    if data.get("status") == "DONE":
        item.closed_at = datetime.now(timezone.utc)
    elif data.get("status") in {"OPEN", "IN_PROGRESS"}:
        item.closed_at = None

    if data.get("status") == "DONE" and previous_status != "DONE" and item.unit_id:
        notify_unit_residents(
            db,
            unit_id=item.unit_id,
            title="Chamado concluído",
            body=f'O chamado "{item.title}" foi concluído.',
            created_by_id=actor.id,
        )

    record_audit(
        db,
        actor=actor,
        action="maintenance.updated",
        entity="maintenance_request",
        entity_id=item.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_maintenance(_get_request(db, item.id))
