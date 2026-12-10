"""Input validation and module-specific business rules."""

from __future__ import annotations

from tests.support import make_cpf, mutate, seed_base, session_as


def resident_payload(ids: dict[str, str], **overrides) -> dict:
    body = {
        "name": "Nova Moradora",
        "email": "nova@test.local",
        "password": "Nova-Senha-2026!",
        "password_confirmation": "Nova-Senha-2026!",
        "cpf": make_cpf("123456789"),
        "phone": "(21) 90000-1234",
        "units": [{"unit_id": ids["unit_a"], "relation": "OWNER"}],
    }
    body.update(overrides)
    return body


def test_invalid_cpf_is_rejected(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        response = mutate(
            admin,
            "POST",
            "/api/residents",
            json=resident_payload(ids, cpf="111.111.111-11"),
        )
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "validation_error"


def test_password_confirmation_must_match(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        response = mutate(
            admin,
            "POST",
            "/api/residents",
            json=resident_payload(ids, password_confirmation="Outra-Senha-2026!"),
        )
        assert response.status_code == 422


def test_weak_password_is_rejected(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        response = mutate(
            admin,
            "POST",
            "/api/residents",
            json=resident_payload(
                ids, password="1234567890", password_confirmation="1234567890"
            ),
        )
        assert response.status_code == 422


def test_resident_is_created_with_unit_link(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        response = mutate(admin, "POST", "/api/residents", json=resident_payload(ids))
        assert response.status_code == 201, response.text
        body = response.json()
        assert len(body["units"]) == 1
        assert body["units"][0]["number"] == "101"

        duplicate_cpf = mutate(
            admin,
            "POST",
            "/api/residents",
            json=resident_payload(ids, email="outra@test.local"),
        )
        assert duplicate_cpf.status_code == 409
        assert duplicate_cpf.json()["error"]["code"] == "cpf_in_use"


def test_resident_vehicle_uses_own_unit(client):
    seed_base()
    with session_as("morador@test.local") as resident:
        own = mutate(
            resident,
            "POST",
            "/api/vehicles",
            json={"plate": "ABC1D23", "model": "Onix"},
        )
        assert own.status_code == 201, own.text
        assert own.json()["unit_label"].endswith("101")

        duplicate = mutate(resident, "POST", "/api/vehicles", json={"plate": "XYZ9K87"})
        assert duplicate.status_code == 409
        assert duplicate.json()["error"]["code"] == "resident_vehicle_limit"

        listing = resident.get("/api/vehicles")
        assert listing.status_code == 200
        assert listing.json()["total"] == 1


def test_staff_vehicle_requires_a_resident(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        missing = mutate(porter, "POST", "/api/vehicles", json={"plate": "XYZ9K87"})
        assert missing.status_code == 422
        assert missing.json()["error"]["code"] == "invalid_resident"

        created = mutate(
            porter,
            "POST",
            "/api/vehicles",
            json={"plate": "XYZ9K87", "resident_user_id": ids["resident_id"]},
        )
        assert created.status_code == 201, created.text
        assert created.json()["unit_label"].endswith("101")


def test_invalid_plate_is_rejected(client):
    seed_base()
    with session_as("morador@test.local") as resident:
        response = mutate(resident, "POST", "/api/vehicles", json={"plate": "INVALID"})
        assert response.status_code == 422


def test_residents_only_see_published_notices(client):
    seed_base()
    with session_as("admin@test.local") as admin:
        draft = mutate(
            admin,
            "POST",
            "/api/notices",
            json={"title": "Rascunho interno", "body": "Ainda não publicado.", "status": "DRAFT"},
        )
        assert draft.status_code == 201
        published = mutate(
            admin,
            "POST",
            "/api/notices",
            json={"title": "Aviso público", "body": "Pode ser lido.", "status": "PUBLISHED"},
        )
        assert published.status_code == 201
        assert published.json()["published_at"] is not None

    with session_as("morador@test.local") as resident:
        listing = resident.get("/api/notices")
        assert listing.status_code == 200
        assert listing.json()["total"] == 1
        assert listing.json()["items"][0]["title"] == "Aviso público"
