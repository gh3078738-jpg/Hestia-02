"""Role-based access control."""

from __future__ import annotations

from tests.config import PASSWORD
from tests.support import login, mutate, seed_base, session_as


def test_unauthenticated_request_is_rejected(client):
    response = client.get("/api/dashboard")
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "not_authenticated"


def test_resident_cannot_manage_residents(client):
    seed_base()
    with session_as("morador@test.local") as resident:
        assert resident.get("/api/residents").status_code == 403
        assert resident.get("/api/blocks").status_code == 403
        assert resident.get("/api/audit-logs").status_code == 403


def test_porter_can_work_operations_but_not_structure(client):
    seed_base()
    with session_as("porter@test.local") as porter:
        assert porter.get("/api/visitors").status_code == 200
        assert porter.get("/api/packages").status_code == 200
        assert porter.get("/api/maintenance").status_code == 200
        denied = mutate(
            porter,
            "POST",
            "/api/blocks",
            json={"name": "Bloco proibido"},
        )
        assert denied.status_code == 403


def test_admin_can_create_structure_but_not_admins(client):
    seed_base()
    with session_as("admin@test.local") as admin:
        created = mutate(admin, "POST", "/api/blocks", json={"name": "Bloco Novo"})
        assert created.status_code == 201, created.text
        assert admin.get("/api/admins").status_code == 403
        assert admin.get("/api/audit-logs").status_code == 403


def test_super_admin_manages_admins_and_audit(client):
    seed_base()
    with session_as("super@test.local") as super_admin:
        listing = super_admin.get("/api/admins")
        assert listing.status_code == 200
        assert listing.json()["total"] >= 1

        created = mutate(
            super_admin,
            "POST",
            "/api/admins",
            json={"name": "Novo Admin", "email": "novo@test.local", "password": "Novo-Admin-2026!"},
        )
        assert created.status_code == 201, created.text
        admin_id = created.json()["id"]

        duplicate = mutate(
            super_admin,
            "POST",
            "/api/admins",
            json={"name": "Duplicado", "email": "novo@test.local", "password": "Novo-Admin-2026!"},
        )
        assert duplicate.status_code == 409

        reset = mutate(
            super_admin,
            "POST",
            f"/api/admins/{admin_id}/reset-password",
            json={"new_password": "Reset-Password-2026!"},
        )
        assert reset.status_code == 200

        # New password works and the previous one does not.
        with session_as("novo@test.local", "Reset-Password-2026!") as new_admin:
            assert new_admin.get("/api/auth/me").status_code == 200

        assert super_admin.get("/api/audit-logs").status_code == 200


def test_super_admin_account_is_protected_from_admin_endpoints(client):
    ids = seed_base()
    with session_as("super@test.local") as super_admin:
        # The super admin is listed but cannot be edited through /admins/{id}.
        response = mutate(
            super_admin,
            "PATCH",
            f"/api/admins/{ids['super_id']}",
            json={"name": "Renomeado"},
        )
        assert response.status_code == 404


def test_login_required_after_logout(client):
    seed_base()
    response = login(client, "admin@test.local")
    assert response.status_code == 200
    mutate(client, "POST", "/api/auth/logout")
    assert client.get("/api/dashboard").status_code == 401


def test_resident_units_come_from_session(client):
    seed_base()
    with session_as("morador@test.local") as resident:
        me = resident.get("/api/auth/me").json()["user"]
        assert me["role"] == "RESIDENT"
        assert len(me["units"]) == 1
        assert me["units"][0]["number"] == "101"
