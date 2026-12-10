"""Operational records: reservations, visitors, packages, maintenance, vehicles."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, Date, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, new_id

if TYPE_CHECKING:
    from app.db.models.property import Space, Unit
    from app.db.models.user import User


class Reservation(Base, TimestampMixin):
    __tablename__ = "reservations"
    __table_args__ = (
        CheckConstraint("start_minute >= 0 AND end_minute <= 1440", name="valid_minutes"),
        CheckConstraint("start_minute < end_minute", name="valid_range"),
        Index("ix_reservations_space_date_status", "space_id", "date", "status"),
        Index("ix_reservations_resident_date", "resident_user_id", "date"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    space_id: Mapped[str] = mapped_column(ForeignKey("spaces.id", ondelete="RESTRICT"), nullable=False)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id", ondelete="RESTRICT"), nullable=False)
    resident_user_id: Mapped[str] = mapped_column(
        ForeignKey("users.id", ondelete="RESTRICT"), nullable=False
    )
    date: Mapped[date] = mapped_column(Date, nullable=False)
    start_minute: Mapped[int] = mapped_column(Integer, nullable=False)
    end_minute: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="CONFIRMED", nullable=False)
    notes: Mapped[str | None] = mapped_column(String(255))
    created_by_id: Mapped[str] = mapped_column(ForeignKey("users.id"), nullable=False)

    space: Mapped[Space] = relationship(back_populates="reservations")
    unit: Mapped[Unit] = relationship(back_populates="reservations")
    resident: Mapped[User] = relationship(foreign_keys=[resident_user_id])
    created_by: Mapped[User] = relationship(foreign_keys=[created_by_id])


class VisitorAccess(Base):
    __tablename__ = "visitor_accesses"
    __table_args__ = (Index("ix_visitor_accesses_status_entry", "status", "entry_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    kind: Mapped[str] = mapped_column(String(30), default="VISITOR", nullable=False)
    unit_id: Mapped[str | None] = mapped_column(ForeignKey("units.id", ondelete="SET NULL"))
    entry_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    exit_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="IN_PROGRESS", nullable=False)
    created_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    unit: Mapped[Unit | None] = relationship(back_populates="visitors")
    created_by: Mapped[User | None] = relationship()


class PackageDelivery(Base):
    __tablename__ = "package_deliveries"
    __table_args__ = (Index("ix_package_deliveries_unit_status", "unit_id", "status"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    description: Mapped[str] = mapped_column(String(255), nullable=False)
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id", ondelete="RESTRICT"), nullable=False)
    recipient: Mapped[str | None] = mapped_column(String(160))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    picked_up_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="WAITING", nullable=False)
    created_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    unit: Mapped[Unit] = relationship(back_populates="packages")
    created_by: Mapped[User | None] = relationship()


class MaintenanceRequest(Base):
    __tablename__ = "maintenance_requests"
    __table_args__ = (Index("ix_maintenance_requests_status_opened", "status", "opened_at"),)

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    unit_id: Mapped[str | None] = mapped_column(ForeignKey("units.id", ondelete="SET NULL"))
    location: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="OPEN", nullable=False)
    opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    created_by_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    unit: Mapped[Unit | None] = relationship(back_populates="maintenance_requests")
    created_by: Mapped[User | None] = relationship()


class Vehicle(Base, TimestampMixin):
    __tablename__ = "vehicles"
    __table_args__ = (
        UniqueConstraint("plate", "unit_id", name="uq_vehicles_plate_unit"),
        Index("ix_vehicles_plate", "plate"),
        UniqueConstraint("resident_user_id", name="uq_vehicles_resident"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    plate: Mapped[str] = mapped_column(String(10), nullable=False)
    brand: Mapped[str | None] = mapped_column(String(100))
    model: Mapped[str | None] = mapped_column(String(100))
    color: Mapped[str | None] = mapped_column(String(60))
    unit_id: Mapped[str] = mapped_column(ForeignKey("units.id", ondelete="CASCADE"), nullable=False)

    resident_user_id: Mapped[str | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL", name="fk_vehicles_resident_user")
    )

    unit: Mapped[Unit] = relationship(back_populates="vehicles")
