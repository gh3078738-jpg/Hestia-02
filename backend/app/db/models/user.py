"""Identity and people models."""

from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, new_id

if TYPE_CHECKING:
    from app.db.models.communication import Notification, NotificationRead
    from app.db.models.property import Unit


class User(Base, TimestampMixin):
    __tablename__ = "users"
    __table_args__ = (Index("ix_users_role_status", "role", "status"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)
    # Incrementing this value invalidates every JWT issued before a password change.
    token_version: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    resident_profile: Mapped[ResidentProfile | None] = relationship(
        back_populates="user", cascade="all, delete-orphan", uselist=False
    )
    employee_profile: Mapped[Employee | None] = relationship(back_populates="user", uselist=False)
    created_notifications: Mapped[list[Notification]] = relationship(
        back_populates="created_by", foreign_keys="Notification.created_by_id"
    )
    notification_reads: Mapped[list[NotificationRead]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class ResidentProfile(Base, TimestampMixin):
    __tablename__ = "resident_profiles"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    cpf: Mapped[str | None] = mapped_column(String(11), unique=True, index=True)
    phone: Mapped[str | None] = mapped_column(String(40))

    user: Mapped[User] = relationship(back_populates="resident_profile")
    unit_links: Mapped[list[UnitResident]] = relationship(
        back_populates="resident", cascade="all, delete-orphan"
    )


class UnitResident(Base):
    """Active and historical links between a resident and a unit."""

    __tablename__ = "unit_residents"
    __table_args__ = (
        UniqueConstraint("unit_id", "resident_id", "moved_in_at", name="uq_unit_resident_move"),
        Index("ix_unit_residents_unit_open", "unit_id", "moved_out_at"),
        Index("ix_unit_residents_resident_open", "resident_id", "moved_out_at"),
        Index(
            "uq_resident_primary_unit",
            "resident_id",
            unique=True,
            sqlite_where=text("moved_out_at IS NULL AND is_primary = 1"),
            postgresql_where=text("moved_out_at IS NULL AND is_primary"),
        ),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id", ondelete="CASCADE"), nullable=False)
    resident_id: Mapped[str] = mapped_column(
        ForeignKey("resident_profiles.id", ondelete="CASCADE"), nullable=False
    )
    relation: Mapped[str] = mapped_column(String(20), default="OWNER", nullable=False)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    moved_in_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    moved_out_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    unit: Mapped[Unit] = relationship(back_populates="resident_links")
    resident: Mapped[ResidentProfile] = relationship(back_populates="unit_links")


class Employee(Base, TimestampMixin):
    __tablename__ = "employees"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), unique=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    position: Mapped[str | None] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(40))
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    user: Mapped[User | None] = relationship(back_populates="employee_profile")
