import pytest

from app.models.event import Event
from tests.factories import valid_event


def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()


def add_seats(client, headers, event_id, payload):
    return client.post(f"/api/events/{event_id}/add-seats", json=payload, headers=headers)


def seats_left(session_factory, event_id):
    with session_factory() as session:
        return session.get(Event, event_id).seats_available


def test_admin_can_add_seats(client, admin_headers, session_factory):
    event = add_event(client, admin_headers, seats_available=100)

    response = add_seats(client, admin_headers, event["id"], {"seats": 50})

    assert response.status_code == 200
    assert response.json()["id"] == event["id"]
    assert response.json()["seats_available"] == 150
    assert seats_left(session_factory, event["id"]) == 150


def test_added_seats_can_be_booked_after_sell_out(client, admin_headers, user_headers):
    event = add_event(client, admin_headers, seats_available=1)
    client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_headers)
    sold_out = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_headers
    )
    assert sold_out.status_code == 409

    add_seats(client, admin_headers, event["id"], {"seats": 2})
    booked = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers
    )

    assert booked.status_code == 201


def test_regular_user_cannot_add_seats(client, admin_headers, user_headers, session_factory):
    event = add_event(client, admin_headers, seats_available=10)

    response = add_seats(client, user_headers, event["id"], {"seats": 5})

    assert response.status_code == 403
    assert seats_left(session_factory, event["id"]) == 10


def test_anonymous_cannot_add_seats(client, admin_headers):
    event = add_event(client, admin_headers)

    response = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 5})

    assert response.status_code == 401


def test_add_seats_to_unknown_event_returns_404(client, admin_headers):
    response = add_seats(client, admin_headers, 9999, {"seats": 5})

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


@pytest.mark.parametrize("payload", [
    {"seats": 0},
    {"seats": -5},
    {"seats": 1.5},
    {"seats": "10"},
    {"seats": True},
    {"seats": 10_000_000_000},
    {},
])
def test_invalid_seat_count_is_rejected_and_seats_unchanged(
    client, admin_headers, session_factory, payload
):
    event = add_event(client, admin_headers, seats_available=10)

    response = add_seats(client, admin_headers, event["id"], payload)

    assert response.status_code == 422
    assert seats_left(session_factory, event["id"]) == 10