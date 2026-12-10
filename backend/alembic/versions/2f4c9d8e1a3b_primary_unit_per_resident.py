"""primary unit is unique per resident

The original partial index allowed one primary resident per unit. Reservations
and vehicles now derive the resident's unit, so the invariant we need is one
primary unit per resident instead.

Revision ID: 2f4c9d8e1a3b
Revises: 8cf6dab5244c
Create Date: 2026-12-06 00:00:00.000000
"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op
import sqlalchemy as sa


revision: str = "2f4c9d8e1a3b"
down_revision: str | None = "8cf6dab5244c"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _dedupe(bind, group_column: str) -> None:
    """Keep a single active primary per group before adding the unique index."""
    duplicates = bind.execute(
        sa.text(
            f"""
            SELECT {group_column} FROM unit_residents
            WHERE moved_out_at IS NULL AND is_primary
            GROUP BY {group_column}
            HAVING COUNT(*) > 1
            """
        )
    ).fetchall()
    for (group_value,) in duplicates:
        keep = bind.execute(
            sa.text(
                f"""
                SELECT id FROM unit_residents
                WHERE {group_column} = :group_value
                  AND moved_out_at IS NULL AND is_primary
                ORDER BY moved_in_at ASC, id ASC
                LIMIT 1
                """
            ),
            {"group_value": group_value},
        ).scalar()
        bind.execute(
            sa.text(
                f"""
                UPDATE unit_residents SET is_primary = :false
                WHERE {group_column} = :group_value
                  AND moved_out_at IS NULL AND is_primary
                  AND id != :keep
                """
            ),
            {"false": False, "group_value": group_value, "keep": keep},
        )


def upgrade() -> None:
    bind = op.get_bind()
    with op.batch_alter_table("unit_residents", schema=None) as batch_op:
        batch_op.drop_index("uq_unit_primary_resident")

    _dedupe(bind, "resident_id")

    with op.batch_alter_table("unit_residents", schema=None) as batch_op:
        batch_op.create_index(
            "uq_resident_primary_unit",
            ["resident_id"],
            unique=True,
            sqlite_where=sa.text("moved_out_at IS NULL AND is_primary = 1"),
            postgresql_where=sa.text("moved_out_at IS NULL AND is_primary"),
        )


def downgrade() -> None:
    bind = op.get_bind()
    with op.batch_alter_table("unit_residents", schema=None) as batch_op:
        batch_op.drop_index("uq_resident_primary_unit")

    _dedupe(bind, "unit_id")

    with op.batch_alter_table("unit_residents", schema=None) as batch_op:
        batch_op.create_index(
            "uq_unit_primary_resident",
            ["unit_id"],
            unique=True,
            sqlite_where=sa.text("moved_out_at IS NULL AND is_primary = 1"),
            postgresql_where=sa.text("moved_out_at IS NULL AND is_primary"),
        )
