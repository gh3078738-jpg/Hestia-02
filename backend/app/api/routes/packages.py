"""Package deliveries: reception and pickup."""

from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, get_current_user, require_staff
from app.core.enums import Role
from app.core.errors import ApiError
from app.db.models import PackageDelivery, Unit, UnitResident, User
from app.db.session import get_db
from app.schemas.common import Page
from app.schemas.operations import PackageCreate, PackageOut, PackageUpdate
from app.services.audit import record_audit
from app.services.notifications import notify_unit_residents
from app.services.serializers import serialize_package

router = APIRouter(prefix="/packages", tags=["packages"])


def _query():
    return select(PackageDelivery).options(
        joinedload(PackageDelivery.unit).joinedload(Unit.block)
    )


def _get_package(db: Session, package_id: str) -> PackageDelivery:
    package = db.scalar(_query().where(PackageDelivery.id == package_id))
    if package is None:
        raise ApiError(404, "package_not_found", "Encomenda não encontrada.")
    return package


def _resident_unit_ids(db: Session, user: User) -> list[str]:
    return list(
        db.scalars(
            select(UnitResident.unit_id).where(
                UnitResident.resident.has(user_id=user.id),
                UnitResident.moved_out_at.is_(None),
            )
        ).all()
    )


@router.get("", response_model=Page[PackageOut])
def list_packages(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(WAITING|PICKED_UP)$"),
    unit_id: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Page[PackageOut]:
    filters = []
    if user.role == Role.RESIDENT:
        filters.append(PackageDelivery.unit_id.in_(_resident_unit_ids(db, user)))
    elif unit_id:
        filters.append(PackageDelivery.unit_id == unit_id)
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            func.lower(PackageDelivery.description).like(needle)
            | func.lower(func.coalesce(PackageDelivery.recipient, "")).like(needle)
        )
    if status:
        filters.append(PackageDelivery.status == status)

    total = int(db.scalar(select(func.count()).select_from(PackageDelivery).where(*filters)) or 0)
    rows = (
        db.scalars(
            _query()
            .where(*filters)
            .order_by(PackageDelivery.received_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_package(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=PackageOut, status_code=201)
def receive_package(
    payload: PackageCreate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> PackageOut:
    if db.get(Unit, payload.unit_id) is None:
        raise ApiError(404, "unit_not_found", "Unidade não encontrada.")
    package = PackageDelivery(
        description=payload.description,
        unit_id=payload.unit_id,
        recipient=payload.recipient,
        received_at=datetime.now(timezone.utc),
        status="WAITING",
        created_by_id=actor.id,
        created_at=datetime.now(timezone.utc),
    )
    db.add(package)
    db.flush()
    description = package.description.strip()
    body = f"{description} está aguardando retirada na portaria."
    if package.recipient:
        body = (
            f"Encomenda para {package.recipient.strip()}: "
            f"{description} aguardando retirada na portaria."
        )
    notify_unit_residents(
        db,
        unit_id=package.unit_id,
        title="Encomenda recebida",
        body=body,
        created_by_id=actor.id,
    )
    record_audit(
        db,
        actor=actor,
        action="package.received",
        entity="package_delivery",
        entity_id=package.id,
        details={"unit_id": payload.unit_id},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_package(_get_package(db, package.id))


@router.patch("/{package_id}", response_model=PackageOut)
def update_package(
    package_id: str,
    payload: PackageUpdate,
    request: Request,
    actor: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> PackageOut:
    package = _get_package(db, package_id)
    if payload.picked_up or payload.status == "PICKED_UP":
        if package.status != "PICKED_UP":
            package.status = "PICKED_UP"
            package.picked_up_at = datetime.now(timezone.utc)
    elif payload.status:
        package.status = str(payload.status)
        if package.status == "WAITING":
            package.picked_up_at = None
    record_audit(
        db,
        actor=actor,
        action="package.updated",
        entity="package_delivery",
        entity_id=package.id,
        details={"status": package.status},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_package(_get_package(db, package.id))
