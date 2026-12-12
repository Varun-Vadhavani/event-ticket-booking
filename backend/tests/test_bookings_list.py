from decimal import Decimal

from app.models.booking import Booking
from app.security import create_access_token
from tests.factories import valid_event, days_from_now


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


def my_bookings(client, headers):
    return client.get("/api/bookings/me", headers=headers)


def update_details(client, headers, event_id, **overrides):
    """Admin edit through PUT, which accepts everything except seats."""
    changes = valid_event(**overrides)
    changes.pop("seats_available")
    response = client.put(f"/api/events/{event_id}", json=changes, headers=headers)
    assert response.status_code == 200


def test_me_returns_only_the_callers_bookings(client, admin_headers, user_headers, make_user):
    other_id = make_user("other@example.com")
    other_headers = {"Authorization": f"Bearer {create_access_token(other_id)}"}
    event = add_event(client, admin_headers)
    mine = book(client, user_headers, event["id"], 2)
    book(client, other_headers, event["id"], 1)

    response = my_bookings(client, user_headers)

    assert response.status_code == 200
    assert [booking["id"] for booking in response.json()] == [mine["id"]]


def test_me_lists_newest_booking_first(client, admin_headers, user_headers):
    first_event = add_event(client, admin_headers, event_code="A")
    second_event = add_event(client, admin_headers, event_code="B")
    first = book(client, user_headers, first_event["id"])
    second = book(client, user_headers, second_event["id"])

    response = my_bookings(client, user_headers)

    assert [booking["id"] for booking in response.json()] == [second["id"], first["id"]]


def test_me_includes_event_details(client, admin_headers, user_headers):
    event = add_event(client, admin_headers, name="Rock Night", venue="City Arena")
    book(client, user_headers, event["id"], 2)

    booking = my_bookings(client, user_headers).json()[0]

    assert booking["tickets"] == 2
    assert booking["status"] == "confirmed"
    assert booking["event"]["id"] == event["id"]
    assert booking["event"]["name"] == "Rock Night"
    assert booking["event"]["venue"] == "City Arena"


def test_confirmed_booking_for_future_event_can_be_cancelled(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)
    book(client, user_headers, event["id"])

    assert my_bookings(client, user_headers).json()[0]["can_cancel"] is True


def test_booking_for_event_that_started_is_listed_but_not_cancellable(
    client, admin_headers, user_headers
):
    event = add_event(client, admin_headers)
    book(client, user_headers, event["id"])
    update_details(client, admin_headers, event["id"], starts_at=days_from_now(-1))

    bookings = my_bookings(client, user_headers).json()

    assert len(bookings) == 1
    assert bookings[0]["can_cancel"] is False


def test_cancelled_booking_is_listed_but_not_cancellable(
    client, admin_headers, user_headers, session_factory
):
    event = add_event(client, admin_headers)
    booking = book(client, user_headers, event["id"])
    with session_factory() as session:
        session.get(Booking, booking["id"]).status = "cancelled"
        session.commit()

    bookings = my_bookings(client, user_headers).json()

    assert bookings[0]["status"] == "cancelled"
    assert bookings[0]["can_cancel"] is False


def test_total_price_is_not_changed_by_later_price_edits(client, admin_headers, user_headers):
    event = add_event(client, admin_headers, ticket_price="10.00")
    book(client, user_headers, event["id"], 3)
    update_details(client, admin_headers, event["id"], ticket_price="99.00")

    booking = my_bookings(client, user_headers).json()[0]

    assert Decimal(booking["total_price"]) == Decimal("30.00")


def test_me_returns_empty_list_when_user_has_no_bookings(client, user_headers):
    response = my_bookings(client, user_headers)

    assert response.status_code == 200
    assert response.json() == []


def test_me_requires_authentication(client):
    response = client.get("/api/bookings/me")

    assert response.status_code == 401