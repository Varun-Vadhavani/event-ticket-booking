import pytest

from app.models.event import Event
from app.services.booking_service import (
    BookingAlreadyCancelledError,
    book_tickets,
    cancel_booking,
)
from tests.factories import valid_event


def test_losing_the_cancellation_race_returns_no_seats(
    client, admin_headers, make_user, session_factory
):
    event = client.post(
        "/api/events", json=valid_event(seats_available=10), headers=admin_headers
    ).json()
    buyer_id = make_user("buyer@example.com")
    with session_factory() as session:
        booking_id = book_tickets(session, buyer_id, event["id"], 4).id  # 6 seats left

    with session_factory() as session:
        real_scalar = session.scalar

        def read_then_let_a_rival_cancel(*args, **kwargs):
            booking = real_scalar(*args, **kwargs)  # we see 'confirmed'...
            session.scalar = real_scalar            # (only intercept the first read)
            with session_factory() as rival:        # ...then a rival cancels and commits
                cancel_booking(rival, buyer_id, booking_id)
            return booking

        session.scalar = read_then_let_a_rival_cancel

        with pytest.raises(BookingAlreadyCancelledError):
            cancel_booking(session, buyer_id, booking_id)

    with session_factory() as session:
        assert session.get(Event, event["id"]).seats_available == 10  # 6 + 4, not 14