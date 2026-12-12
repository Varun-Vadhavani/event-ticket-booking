from decimal import Decimal

from app.models.event import Event
from app.security import create_access_token
from tests.factories import days_from_now, valid_event

def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()

def book(client, headers, event_id, tickets=1):
    response = client.post(
        f"/api/events/{event_id}/book", json={"tickets": tickets}, headers=headers
    )
    assert response.status_code == 201
    return response.json()

def cancel(client, headers, booking_id):
    return client.post(f"/api/bookings/{booking_id}/cancel", headers=headers)

def seats_left(session_factory, event_id):
    with session_factory() as session:
        return session.get(Event, event_id).seats_available

def move_event_to_the_past(client, admin_headers, event_id):
    """Simulate 'the event has started' by editing its start time (PUT ignores seats)."""
    changes = valid_event(starts_at=days_from_now(-1))
    changes.pop("seats_available")
    response = client.put(f"/api/events/{event_id}", json=changes, headers=admin_headers)
    assert response.status_code == 200

def test_owner_can_cancel_booking(client, admin_headers, user_headers):
    event = add_event(client, admin_headers, ticket_price="10.00")
    booking = book(client, user_headers, event["id"], 3)

    response = cancel(client, user_headers, booking["id"])

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == booking["id"]
    assert body["status"] == "cancelled"
    assert body["can_cancel"] is False
    assert body["tickets"] == 3
    assert Decimal(body["total_price"]) == Decimal("30.00")
    # The change is saved, not just echoed back.
    listed = client.get("/api/bookings/me", headers=user_headers).json()
    assert listed[0]["status"] == "cancelled"

def test_cancelling_returns_tickets_to_available_seats(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers, seats_available=10)
    booking = book(client, user_headers, event["id"], 4)
    assert seats_left(session_factory, event["id"]) == 6

    cancel(client, user_headers, booking["id"])

    assert seats_left(session_factory, event["id"]) == 10

def test_cancelled_seats_can_be_booked_again(client, admin_headers, user_headers):
    event = add_event(client, admin_headers, seats_available=2)
    booking = book(client, user_headers, event["id"], 2)
    sold_out = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_headers
    )
    assert sold_out.status_code == 409

    cancel(client, user_headers, booking["id"])

    assert book(client, user_headers, event["id"], 2)["status"] == "confirmed"

def test_cannot_cancel_someone_elses_booking(
    client, admin_headers, user_headers, make_user, session_factory
):
    event = add_event(client, admin_headers, seats_available=10)
    booking = book(client, user_headers, event["id"], 2)
    other_id = make_user("other@example.com")
    other_headers = {"Authorization": f"Bearer {create_access_token(other_id)}"}

    response = cancel(client, other_headers, booking["id"])

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"
    assert seats_left(session_factory, event["id"]) == 8
    assert client.get("/api/bookings/me", headers=user_headers).json()[0]["status"] == "confirmed"

def test_admin_cannot_cancel_a_users_booking(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)
    booking = book(client, user_headers, event["id"])

    response = cancel(client, admin_headers, booking["id"])

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"

def test_cancel_unknown_booking_returns_404(client, user_headers):
    response = cancel(client, user_headers, 9999)

    assert response.status_code == 404
    assert response.json()["detail"] == "Booking not found"

def test_booking_cannot_be_cancelled_twice(client, admin_headers, user_headers, session_factory):
    event = add_event(client, admin_headers, seats_available=10)
    booking = book(client, user_headers, event["id"], 4)
    assert cancel(client, user_headers, booking["id"]).status_code == 200

    second = cancel(client, user_headers, booking["id"])

    assert second.status_code == 409
    assert second.json()["detail"] == "Booking is already cancelled"
    assert seats_left(session_factory, event["id"]) == 10  # not 14

def test_cannot_cancel_after_event_has_started(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers, seats_available=10)
    booking = book(client, user_headers, event["id"], 2)
    move_event_to_the_past(client, admin_headers, event["id"])

    response = cancel(client, user_headers, booking["id"])

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has already started"
    assert seats_left(session_factory, event["id"]) == 8
    assert client.get("/api/bookings/me", headers=user_headers).json()[0]["status"] == "confirmed"

def test_anonymous_cannot_cancel(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)
    booking = book(client, user_headers, event["id"])

    response = client.post(f"/api/bookings/{booking['id']}/cancel")

    assert response.status_code == 401