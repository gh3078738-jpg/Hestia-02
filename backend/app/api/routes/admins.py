"""Administrator account management (SUPER_ADMIN only)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_client_ip, require_super_admin
from app.core.errors import ApiError
from app.core.security import hash_password
from app.db.models import User
from app.db.session import get_db
from app.schemas.common import MessageResponse, Page
from app.schemas.users import AdminCreate, AdminOut, AdminPasswordReset, AdminUpdate
from app.services.audit import record_audit
from app.services.serializers import serialize_user

router = APIRouter(prefix="/admins", tags=["admins"])


def _get_admin(db: Session, admin_id: str) -> User:
    admin = db.get(User, admin_id)
    if admin is None or admin.role != "ADMIN":
        raise ApiError(404, "admin_not_found", "Administrador não encontrado.")
    return admin


@router.get("", response_model=Page[AdminOut])
def list_admins(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    status: str | None = Query(default=None, pattern="^(ACTIVE|INACTIVE)$"),
    _: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> Page[AdminOut]:
    filters = [User.role.in_(["ADMIN", "SUPER_ADMIN"])]
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(or_(func.lower(User.name).like(needle), func.lower(User.email).like(needle)))
    if status:
        filters.append(User.status == status)

    total = int(db.scalar(select(func.count()).select_from(User).where(*filters)) or 0)
    rows = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.role.asc(), User.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(items=[AdminOut(**serialize_user(row).model_dump()) for row in rows], total=total, page=page, page_size=page_size)


@router.post("", response_model=AdminOut, status_code=201)
def create_admin(
    payload: AdminCreate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> AdminOut:
    email = payload.email.lower().strip()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise ApiError(409, "email_in_use", "Já existe uma conta com este e-mail.")

    admin = User(
        name=payload.name,
        email=email,
        password_hash=hash_password(payload.password),
        role="ADMIN",
        status="ACTIVE",
    )
    db.add(admin)
    db.flush()
    record_audit(
        db,
        actor=actor,
        action="admin.created",
        entity="user",
        entity_id=admin.id,
        details={"email": email},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(admin)
    return AdminOut(**serialize_user(admin).model_dump())


@router.patch("/{admin_id}", response_model=AdminOut)
def update_admin(
    admin_id: str,
    payload: AdminUpdate,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> AdminOut:
    admin = _get_admin(db, admin_id)
    data = payload.model_dump(exclude_unset=True)

    if "email" in data and data["email"]:
        email = str(data["email"]).lower().strip()
        existing = db.scalar(
            select(User.id).where(func.lower(User.email) == email, User.id != admin.id)
        )
        if existing:
            raise ApiError(409, "email_in_use", "Já existe uma conta com este e-mail.")
        data["email"] = email

    for field, value in data.items():
        setattr(admin, field, value)

    record_audit(
        db,
        actor=actor,
        action="admin.updated",
        entity="user",
        entity_id=admin.id,
        details={"fields": sorted(data.keys())},
        ip_address=get_client_ip(request),
    )
    db.commit()
    db.refresh(admin)
    return AdminOut(**serialize_user(admin).model_dump())


@router.post("/{admin_id}/reset-password", response_model=MessageResponse)
def reset_admin_password(
    admin_id: str,
    payload: AdminPasswordReset,
    request: Request,
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    admin = _get_admin(db, admin_id)
    admin.password_hash = hash_password(payload.new_password)
    admin.token_version += 1  # signs the admin out everywhere
    record_audit(
        db,
        actor=actor,
        action="admin.password_reset",
        entity="user",
        entity_id=admin.id,
        ip_address=get_client_ip(request),
    )
    db.commit()
    return MessageResponse(message="Senha redefinida. O administrador deve entrar novamente.")
