"""Composition of every versioned API router."""

from fastapi import APIRouter

from app.api.routes import (
    admins,
    audit,
    auth,
    blocks,
    dashboard,
    employees,
    health,
    maintenance,
    notices,
    notifications,
    packages,
    reservations,
    residents,
    spaces,
    units,
    users,
    vehicles,
    visitors,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(health.router)
api_router.include_router(auth.router)
api_router.include_router(dashboard.router)
api_router.include_router(users.router)
api_router.include_router(admins.router)
api_router.include_router(residents.router)
api_router.include_router(employees.router)
api_router.include_router(blocks.router)
api_router.include_router(units.router)
api_router.include_router(spaces.router)
api_router.include_router(reservations.router)
api_router.include_router(visitors.router)
api_router.include_router(packages.router)
api_router.include_router(maintenance.router)
api_router.include_router(vehicles.router)
api_router.include_router(notices.router)
api_router.include_router(notifications.router)
api_router.include_router(audit.router)
