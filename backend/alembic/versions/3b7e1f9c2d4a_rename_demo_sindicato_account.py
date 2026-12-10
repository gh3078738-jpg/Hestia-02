"""rename demo syndic account to administrator

The demo seed used to create ``sindico@hestia.local`` with the ADMIN role. Once
the SUPER_ADMIN role is presented as "Síndico", that name became misleading:
the síndico is the SUPER_ADMIN account created from the environment, while the
demo management account is an administrator.

This migration only touches the exact seeded shape and is safe to run on any
database that never used the demo seed.

Revision ID: 3b7e1f9c2d4a
Revises: 2f4c9d8e1a3b
Create Date: 2026-12-09 00:00:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa


revision: str = "3b7e1f9c2d4a"
down_revision: str | None = "2f4c9d8e1a3b"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

OLD_EMAIL = "sindico@hestia.local"
OLD_NAME = "Síndico Héstia"
NEW_EMAIL = "administrador@hestia.local"
NEW_NAME = "Administrador Héstia"


def _seeded_user_id(bind, email: str, name: str) -> str | None:
    return bind.execute(
        sa.text(
            """
            SELECT id FROM users
            WHERE email = :email AND name = :name AND role = 'ADMIN'
            """
        ),
        {"email": email, "name": name},
    ).scalar()


def _email_exists(bind, email: str) -> bool:
    return bind.execute(
        sa.text("SELECT 1 FROM users WHERE email = :email"),
        {"email": email},
    ).scalar() is not None


def upgrade() -> None:
    bind = op.get_bind()
    user_id = _seeded_user_id(bind, OLD_EMAIL, OLD_NAME)
    if user_id is None or _email_exists(bind, NEW_EMAIL):
        return
    bind.execute(
        sa.text(
            """
            UPDATE users
            SET email = :new_email,
                name = :new_name,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :id
            """
        ),
        {"new_email": NEW_EMAIL, "new_name": NEW_NAME, "id": user_id},
    )


def downgrade() -> None:
    bind = op.get_bind()
    user_id = _seeded_user_id(bind, NEW_EMAIL, NEW_NAME)
    if user_id is None or _email_exists(bind, OLD_EMAIL):
        return
    bind.execute(
        sa.text(
            """
            UPDATE users
            SET email = :old_email,
                name = :old_name,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = :id
            """
        ),
        {"old_email": OLD_EMAIL, "old_name": OLD_NAME, "id": user_id},
    )
