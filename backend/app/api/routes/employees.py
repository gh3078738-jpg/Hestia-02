"""Employee records and optional porter portal access."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_client_ip, require_admin, require_staff
from app.core.errors import ApiError
from app.core.security import hash_password
from app.db.models import Employee, User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.users import (
    AdminPasswordReset,
    EmployeeCreate,
    EmployeeOut,
    EmployeeUpdate,
)
from app.services.audit import record_audit
from app.services.serializers import serialize_employee

router = APIRouter(prefix="/employees", tags=["employees"])


def _get_employee(db: Session, employee_id: str) -> Employee:
    employee = db.scalar(
        select(Employee).options(joinedload(Employee.user)).where(Employee.id == employee_id)
    )
    if employee is None:
        raise ApiError(404, "employee_not_found", "Funcionário não encontrado.")
    return employee


@router.get("", response_model=Page[EmployeeOut])
def list_employees(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[EmployeeOut]:
    filters = []
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            or_(
                func.lower(Employee.name).like(needle),
                func.lower(Employee.position).like(needle),
            )
        )
    if status:
        filters.append(Employee.status == status)

    total = int(db.scalar(select(func.count()).select_from(Employee).where(*filters)) or 0)
    rows = (
        db.scalars(
            select(Employee)
            .options(joinedload(Employee.user))
            .where(*filters)
            .order_by(Employee.name.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .unique()
        .all()
    )
    return Page(items=[serialize_employee(row) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=EmployeeOut, status_code=201)
def create_employee(
    payload: EmployeeCreate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> EmployeeOut:
    linked_user: User | None = None
    if payload.email and payload.password:
        email = payload.email.lower().strip()
        if db.scalar(select(User.id).where(func.lower(User.email) == email)):
            raise ApiError(409, "email_in_use", "Já existe uma conta com este e-mail.")
        linked_user = User(
            name=payload.name,
            email=email,
            password_hash=hash_password(payload.password),
            role="PORTER",
            status="ACTIVE",
        )
        db.add(linked_user)

    employee = Employee(
        name=payload.name,
        position=payload.position,
        phone=payload.phone,
        status="ACTIVE",
        user=linked_user,
    )
    db.add(employee)
    db.flush()
    record_audit(
        db,
        actor=actor,
        action="employee.created",
        entity="employee",
        entity_id=employee.id,
        details={"portal_access": linked_user is not None},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_employee(_get_employee(db, employee.id))


@router.patch("/{employee_id}", response_model=EmployeeOut)
def update_employee(
    employee_id: str,
    payload: EmployeeUpdate,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> EmployeeOut:
    employee = _get_employee(db, employee_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(employee, field, value)
    # Keep an optional portal account in sync with the staff status.
    if "status" in data and employee.user is not None:
        employee.user.status = data["status"]

    record_audit(
        db,
        actor=actor,
        action="employee.updated",
        entity="employee",
        entity_id=employee.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    return serialize_employee(_get_employee(db, employee.id))


@router.post("/{employee_id}/reset-password", response_model=MessageResponse)
def reset_employee_password(
    employee_id: str,
    payload: AdminPasswordReset,
    request: Request,
    actor: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    employee = _get_employee(db, employee_id)
    if employee.user is None:
        raise ApiError(409, "no_portal_access", "Este funcionário não possui acesso ao sistema.")
    employee.user.password_hash = hash_password(payload.new_password)
    employee.user.token_version += 1
    record_audit(
        db,
        actor=actor,
        action="employee.password_reset",
        entity="employee",
        entity_id=employee.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Senha redefinida. O funcionário deve entrar novamente.")
