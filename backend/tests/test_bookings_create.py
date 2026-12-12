from decimal import Decimal

import pytest

from app.models.event import Event
from tests.factories import days_from_now, valid_event


def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()


def seats_left(session_factory, event_id):
    """Read the seat count straight from the database, so past events can be checked too."""
    with session_factory() as session:
        return session.get(Event, event_id).seats_available


def book(client, headers, event_id, tickets):
    return client.post(f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers)


def test_user_can_book_tickets(client, admin_headers, user_headers, session_factory):
    event = add_event(client, admin_headers, ticket_price="19.99", seats_available=100)

    response = book(client, user_headers, event["id"], 3)

    assert response.status_code == 201
    body = response.json()
    me = client.get("/api/auth/me", headers=user_headers).json()
    assert body["user_id"] == me["id"]
    assert body["event_id"] == event["id"]
    assert body["tickets"] == 3
    assert Decimal(body["total_price"]) == Decimal("59.97")
    assert body["status"] == "confirmed"
    assert body["booked_at"]
    assert seats_left(session_factory, event["id"]) == 97


def test_booking_every_remaining_seat_then_sold_out(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers, seats_available=2)

    assert book(client, user_headers, event["id"], 2).status_code == 201
    response = book(client, user_headers, event["id"], 1)

    assert response.status_code == 409
    assert seats_left(session_factory, event["id"]) == 0


def test_booking_more_than_available_is_rejected(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers, seats_available=3)

    response = book(client, user_headers, event["id"], 4)

    assert response.status_code == 409
    assert response.json()["detail"] == "Not enough seats available"
    assert seats_left(session_factory, event["id"]) == 3


@pytest.mark.parametrize("payload", [
    {"tickets": 0},
    {"tickets": -2},
    {"tickets": 1.5},
    {"tickets": "2"},
    {"tickets": True},
    {},
])
def test_invalid_ticket_count_is_rejected_and_seats_unchanged(
    client, admin_headers, user_headers, session_factory, payload
):
    event = add_event(client, admin_headers, seats_available=10)

    response = client.post(
        f"/api/events/{event['id']}/book", json=payload, headers=user_headers
    )

    assert response.status_code == 422
    assert seats_left(session_factory, event["id"]) == 10


def test_event_that_already_started_cannot_be_booked(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers, starts_at=days_from_now(-1), seats_available=10)

    response = book(client, user_headers, event["id"], 1)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert seats_left(session_factory, event["id"]) == 10


def test_booking_unknown_event_returns_404(client, user_headers):
    response = book(client, user_headers, 9999, 1)

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_anonymous_cannot_book(client, admin_headers):
    event = add_event(client, admin_headers)

    response = client.post(f"/api/events/{event['id']}/book", json={"tickets": 1})

    assert response.status_code == 401