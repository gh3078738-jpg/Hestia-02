"""Condominium structure: blocks, units and shared spaces."""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, new_id

if TYPE_CHECKING:
    from app.db.models.operations import MaintenanceRequest, PackageDelivery, Reservation, Vehicle, VisitorAccess
    from app.db.models.user import UnitResident


class Block(Base, TimestampMixin):
    __tablename__ = "blocks"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    address: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    units: Mapped[list[Unit]] = relationship(back_populates="block")


class Unit(Base, TimestampMixin):
    __tablename__ = "units"
    __table_args__ = (
        UniqueConstraint("block_id", "number", name="uq_units_block_number"),
        Index("ix_units_block_status", "block_id", "status"),
    )

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    block_id: Mapped[str] = mapped_column(ForeignKey("blocks.id", ondelete="RESTRICT"), nullable=False)
    number: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    block: Mapped[Block] = relationship(back_populates="units")
    resident_links: Mapped[list[UnitResident]] = relationship(
        back_populates="unit", cascade="all, delete-orphan"
    )
    vehicles: Mapped[list[Vehicle]] = relationship(back_populates="unit", cascade="all, delete-orphan")
    reservations: Mapped[list[Reservation]] = relationship(back_populates="unit")
    packages: Mapped[list[PackageDelivery]] = relationship(back_populates="unit")
    visitors: Mapped[list[VisitorAccess]] = relationship(back_populates="unit")
    maintenance_requests: Mapped[list[MaintenanceRequest]] = relationship(back_populates="unit")


class Space(Base, TimestampMixin):
    __tablename__ = "spaces"

    id: Mapped[str] = mapped_column(String(32), primary_key=True, default=new_id)
    name: Mapped[str] = mapped_column(String(160), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    capacity: Mapped[int | None] = mapped_column(Integer)
    location: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(20), default="ACTIVE", nullable=False)

    reservations: Mapped[list[Reservation]] = relationship(back_populates="space")
