"""Notifications are read/dismissed per user, not globally."""

from __future__ import annotations

from datetime import timedelta

from app.core.validation import today_in_sao_paulo
from tests.support import mutate, seed_base, session_as


def create_broadcast(admin, **overrides) -> dict:
    body = {
        "title": "Aviso de teste",
        "body": "Conteúdo do aviso de teste.",
        "audience": "ALL",
    }
    body.update(overrides)
    response = mutate(admin, "POST", "/api/notifications", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_broadcast_read_state_is_per_user(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        notification = create_broadcast(admin)

    with session_as("morador@test.local") as first:
        assert first.get("/api/notifications/unread-count").json()["count"] == 1
        read = mutate(first, "POST", f"/api/notifications/{notification['id']}/read")
        assert read.status_code == 200
        assert read.json()["read_at"] is not None
        assert first.get("/api/notifications/unread-count").json()["count"] == 0

    with session_as("morador2@test.local") as second:
        # The first resident's read must not affect the second resident.
        assert second.get("/api/notifications/unread-count").json()["count"] == 1
        listing = second.get("/api/notifications").json()["items"]
        assert listing[0]["read_at"] is None


def test_dismissed_notifications_are_hidden_by_default(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        notification = create_broadcast(admin, title="Pode ser dispensado")

    with session_as("morador@test.local") as resident:
        dismissed = mutate(
            resident, "POST", f"/api/notifications/{notification['id']}/dismiss"
        )
        assert dismissed.status_code == 200
        assert dismissed.json()["dismissed_at"] is not None

        assert resident.get("/api/notifications").json()["total"] == 0
        included = resident.get("/api/notifications?include_dismissed=true").json()
        assert included["total"] == 1


def test_direct_notification_is_private(client):
    ids = seed_base()
    with session_as("admin@test.local") as admin:
        notification = create_broadcast(
            admin,
            title="Somente para um morador",
            audience="USER",
            recipient_id=ids["resident_id"],
        )

    with session_as("morador@test.local") as target:
        assert target.get("/api/notifications").json()["total"] == 1

    with session_as("morador2@test.local") as other:
        assert other.get("/api/notifications").json()["total"] == 0
        blocked = mutate(other, "POST", f"/api/notifications/{notification['id']}/read")
        assert blocked.status_code == 404


def test_user_audience_requires_recipient(client):
    seed_base()
    with session_as("admin@test.local") as admin:
        response = mutate(
            admin,
            "POST",
            "/api/notifications",
            json={"title": "Sem destinatário", "body": "Falha esperada", "audience": "USER"},
        )
        assert response.status_code == 422


def test_resident_cannot_send_notifications(client):
    seed_base()
    with session_as("morador@test.local") as resident:
        response = mutate(
            resident,
            "POST",
            "/api/notifications",
            json={"title": "Tentativa", "body": "Sem permissão", "audience": "ALL"},
        )
        assert response.status_code == 403


def test_publishing_a_notice_notifies_residents_only_once(client):
    seed_base()
    with session_as("admin@test.local") as admin:
        created = mutate(
            admin,
            "POST",
            "/api/notices",
            json={
                "title": "Aviso que será publicado",
                "body": "Conteúdo do aviso.",
                "status": "DRAFT",
            },
        )
        assert created.status_code == 201, created.text
        notice_id = created.json()["id"]

    with session_as("morador@test.local") as resident:
        assert resident.get("/api/notifications/unread-count").json()["count"] == 0

    with session_as("admin@test.local") as admin:
        published = mutate(admin, "PATCH", f"/api/notices/{notice_id}", json={"status": "PUBLISHED"})
        assert published.status_code == 200, published.text

    with session_as("morador@test.local") as resident:
        assert resident.get("/api/notifications/unread-count").json()["count"] == 1

    with session_as("admin@test.local") as admin:
        # Editing an already published notice must not notify again.
        mutate(admin, "PATCH", f"/api/notices/{notice_id}", json={"title": "Título editado"})

    with session_as("morador@test.local") as resident:
        assert resident.get("/api/notifications/unread-count").json()["count"] == 1


def reservation_payload(ids: dict[str, str], **overrides) -> dict:
    body = {
        "space_id": ids["space_id"],
        "date": (today_in_sao_paulo() + timedelta(days=1)).isoformat(),
        "start": "10:00",
        "end": "12:00",
    }
    body.update(overrides)
    return body


def test_package_received_notifies_unit_residents(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        response = mutate(
            porter,
            "POST",
            "/api/packages",
            json={"description": "Caixa de teste", "unit_id": ids["unit_a"]},
        )
        assert response.status_code == 201, response.text

    with session_as("morador@test.local") as resident:
        items = resident.get("/api/notifications").json()["items"]
        assert len(items) == 1
        assert items[0]["title"] == "Encomenda recebida"
        assert "Caixa de teste" in items[0]["body"]

    with session_as("morador2@test.local") as other:
        assert other.get("/api/notifications").json()["total"] == 0


def test_pending_reservation_notifies_staff(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        response = mutate(
            resident, "POST", "/api/reservations", json=reservation_payload(ids)
        )
        assert response.status_code == 201, response.text

    with session_as("admin@test.local") as admin:
        assert admin.get("/api/notifications/unread-count").json()["count"] == 1

    with session_as("porter@test.local") as porter:
        assert porter.get("/api/notifications/unread-count").json()["count"] == 1

    with session_as("morador@test.local") as resident:
        # The requester already knows; only staff need to approve it.
        assert resident.get("/api/notifications/unread-count").json()["count"] == 0


def test_confirmed_reservation_notifies_resident(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        response = mutate(
            porter,
            "POST",
            "/api/reservations",
            json=reservation_payload(ids, resident_user_id=ids["resident_id"]),
        )
        assert response.status_code == 201, response.text

    with session_as("morador@test.local") as resident:
        items = resident.get("/api/notifications").json()["items"]
        assert len(items) == 1
        assert items[0]["title"] == "Reserva confirmada"

    with session_as("morador2@test.local") as other:
        assert other.get("/api/notifications").json()["total"] == 0


def test_reservation_status_change_notifies_resident(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        created = mutate(
            resident, "POST", "/api/reservations", json=reservation_payload(ids)
        )
        reservation_id = created.json()["id"]

    with session_as("porter@test.local") as porter:
        confirmed = mutate(
            porter,
            "PATCH",
            f"/api/reservations/{reservation_id}/status",
            json={"status": "CONFIRMED"},
        )
        assert confirmed.status_code == 200, confirmed.text

        cancelled = mutate(
            porter,
            "PATCH",
            f"/api/reservations/{reservation_id}/status",
            json={"status": "CANCELLED"},
        )
        assert cancelled.status_code == 200, cancelled.text

    with session_as("morador@test.local") as resident:
        titles = [item["title"] for item in resident.get("/api/notifications").json()["items"]]
        assert titles == ["Reserva cancelada", "Reserva confirmada"]


def test_resident_cancellation_does_not_notify_themselves(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        created = mutate(
            resident, "POST", "/api/reservations", json=reservation_payload(ids)
        )
        cancelled = mutate(
            resident,
            "PATCH",
            f"/api/reservations/{created.json()['id']}/status",
            json={"status": "CANCELLED"},
        )
        assert cancelled.status_code == 200, cancelled.text
        assert resident.get("/api/notifications").json()["total"] == 0


def test_maintenance_done_notifies_unit_residents_once(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        created = mutate(
            porter,
            "POST",
            "/api/maintenance",
            json={
                "title": "Vazamento na cozinha",
                "description": "Torneira pingando.",
                "unit_id": ids["unit_a"],
            },
        )
        assert created.status_code == 201, created.text
        request_id = created.json()["id"]

        done = mutate(
            porter,
            "PATCH",
            f"/api/maintenance/{request_id}",
            json={"status": "DONE"},
        )
        assert done.status_code == 200, done.text

        # Re-saving a closed request must not notify again.
        again = mutate(
            porter,
            "PATCH",
            f"/api/maintenance/{request_id}",
            json={"status": "DONE"},
        )
        assert again.status_code == 200, again.text

    with session_as("morador@test.local") as resident:
        items = resident.get("/api/notifications").json()["items"]
        assert len(items) == 1
        assert items[0]["title"] == "Chamado concluído"

    with session_as("morador2@test.local") as other:
        assert other.get("/api/notifications").json()["total"] == 0
