"""Reservation availability, overlap and concurrency."""

from __future__ import annotations

import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

from app.core.validation import today_in_sao_paulo
from tests.support import mutate, seed_base, session_as


def payload(ids: dict[str, str], start: str, end: str, **overrides) -> dict:
    body = {
        "space_id": ids["space_id"],
        "date": (today_in_sao_paulo() + timedelta(days=1)).isoformat(),
        "start": start,
        "end": end,
    }
    body.update(overrides)
    return body


def test_resident_books_own_unit_as_pending(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        response = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "10:00", "12:00")
        )
        assert response.status_code == 201, response.text
        body = response.json()
        assert body["start"] == "10:00"
        assert body["status"] == "PENDING"
        # The unit is derived from the resident's active link.
        assert body["unit_id"] == ids["unit_a"]


def test_overlapping_reservation_is_rejected(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        first = mutate(resident, "POST", "/api/reservations", json=payload(ids, "10:00", "12:00"))
        assert first.status_code == 201

        overlap = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "11:00", "13:00")
        )
        assert overlap.status_code == 409
        assert overlap.json()["error"]["code"] == "reservation_conflict"

        adjacent = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "12:00", "13:00")
        )
        assert adjacent.status_code == 201, adjacent.text


def test_reservation_rejects_past_date_and_invalid_range(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        past = payload(ids, "10:00", "11:00")
        past["date"] = (today_in_sao_paulo() - timedelta(days=1)).isoformat()
        response = mutate(resident, "POST", "/api/reservations", json=past)
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "date_in_past"

        inverted = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "12:00", "11:00")
        )
        assert inverted.status_code == 422


def test_staff_books_for_a_resident_as_confirmed(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        response = mutate(
            porter,
            "POST",
            "/api/reservations",
            json=payload(ids, "09:00", "10:00", resident_user_id=ids["resident_id"]),
        )
        assert response.status_code == 201, response.text
        body = response.json()
        assert body["status"] == "CONFIRMED"
        assert body["resident_user_id"] == ids["resident_id"]
        assert body["unit_id"] == ids["unit_a"]


def test_staff_booking_requires_a_resident(client):
    ids = seed_base()
    with session_as("porter@test.local") as porter:
        response = mutate(porter, "POST", "/api/reservations", json=payload(ids, "09:00", "10:00"))
        assert response.status_code == 422
        assert response.json()["error"]["code"] == "invalid_resident"


def test_staff_can_cancel_a_resident_reservation(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        created = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "14:00", "16:00")
        )
        reservation_id = created.json()["id"]

    with session_as("porter@test.local") as porter:
        cancelled = mutate(
            porter,
            "PATCH",
            f"/api/reservations/{reservation_id}/status",
            json={"status": "CANCELLED"},
        )
        assert cancelled.status_code == 200
        assert cancelled.json()["status"] == "CANCELLED"


def test_resident_cannot_confirm_reservation(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        created = mutate(
            resident, "POST", "/api/reservations", json=payload(ids, "08:00", "09:00")
        )
        response = mutate(
            resident,
            "PATCH",
            f"/api/reservations/{created.json()['id']}/status",
            json={"status": "PENDING"},
        )
        assert response.status_code == 403


def test_resident_only_lists_own_reservations(client):
    ids = seed_base()
    with session_as("morador@test.local") as resident:
        mutate(resident, "POST", "/api/reservations", json=payload(ids, "08:00", "09:00"))

    with session_as("morador2@test.local") as other:
        listing = other.get("/api/reservations")
        assert listing.status_code == 200
        assert listing.json()["total"] == 0


def test_concurrent_bookings_allow_only_one(client):
    ids = seed_base()
    body = payload(ids, "18:00", "20:00")
    barrier = threading.Barrier(2)

    with session_as("morador@test.local") as first, session_as("morador@test.local") as second:

        def attempt(session):
            barrier.wait(timeout=5)
            return mutate(session, "POST", "/api/reservations", json=body)

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = [future.result() for future in [pool.submit(attempt, first), pool.submit(attempt, second)]]

    codes = sorted(result.status_code for result in results)
    assert codes == [201, 409], [result.text for result in results]
