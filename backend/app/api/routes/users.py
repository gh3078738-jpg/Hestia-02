"""Authenticated user directory used by pickers and notification targeting."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.api.deps import require_staff
from app.core.enums import Role
from app.db.models import User
from app.db.session import get_db
from app.schemas.common import Page
from app.schemas.users import UserOut
from app.services.serializers import serialize_user

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=Page[UserOut])
def list_users(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
    search: str | None = Query(default=None, max_length=120),
    role: Role | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    _: User = Depends(require_staff),
    db: Session = Depends(get_db),
) -> Page[UserOut]:
    filters = []
    if role:
        filters.append(User.role == str(role))
    else:
        filters.append(User.role != Role.SUPER_ADMIN)
    if not include_inactive:
        filters.append(User.status == "ACTIVE")
    if search:
        needle = f"%{search.strip().lower()}%"
        filters.append(
            or_(func.lower(User.name).like(needle), func.lower(User.email).like(needle))
        )

    total = int(db.scalar(select(func.count()).select_from(User).where(*filters)) or 0)
    rows = db.scalars(
        select(User)
        .where(*filters)
        .order_by(User.name.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(items=[serialize_user(row) for row in rows], total=total, page=page, page_size=page_size)
