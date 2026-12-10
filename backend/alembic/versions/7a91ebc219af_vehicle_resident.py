"""Enforce one vehicle per resident."""

import sqlalchemy as sa
from alembic import op

revision = "7a91ebc219af"
down_revision = "3b7e1f9c2d4a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.batch_alter_table("vehicles") as batch:
        batch.add_column(sa.Column("resident_user_id", sa.String(32), nullable=True))
        batch.create_foreign_key(
            "fk_vehicles_resident_user", "users", ["resident_user_id"], ["id"], ondelete="SET NULL"
        )
        batch.create_unique_constraint("uq_vehicles_resident", ["resident_user_id"])

    # Assign the earliest vehicle only when the current unit has one resident.
    # Keep ambiguous and additional legacy vehicles available to staff.
    op.execute(sa.text("""
        WITH sole_resident AS (
            SELECT links.unit_id, MIN(profiles.user_id) AS user_id
            FROM unit_residents AS links
            JOIN resident_profiles AS profiles ON profiles.id = links.resident_id
            WHERE links.moved_out_at IS NULL
            GROUP BY links.unit_id
            HAVING COUNT(DISTINCT profiles.user_id) = 1
        ), ranked AS (
            SELECT vehicles.id, sole_resident.user_id,
                   ROW_NUMBER() OVER (
                       PARTITION BY sole_resident.user_id ORDER BY vehicles.created_at, vehicles.id
                   ) AS position
            FROM vehicles
            JOIN sole_resident ON sole_resident.unit_id = vehicles.unit_id
        )
        UPDATE vehicles
        SET resident_user_id = ranked.user_id
        FROM ranked
        WHERE vehicles.id = ranked.id AND ranked.position = 1
    """))


def downgrade() -> None:
    with op.batch_alter_table("vehicles") as batch:
        batch.drop_constraint("uq_vehicles_resident", type_="unique")
        batch.drop_constraint("fk_vehicles_resident_user", type_="foreignkey")
        batch.drop_column("resident_user_id")
