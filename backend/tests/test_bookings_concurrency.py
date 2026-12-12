import threading
from concurrent.futures import ThreadPoolExecutor

from app.models.event import Event
from app.services.booking_service import (
    BookingAlreadyCancelledError,
    book_tickets,
    cancel_booking,
)
from tests.factories import valid_event


def test_simultaneous_cancellations_return_seats_only_once(
    client, admin_headers, make_user, session_factory
):
    event = client.post(
        "/api/events", json=valid_event(seats_available=10), headers=admin_headers
    ).json()
    buyer_id = make_user("buyer@example.com")
    with session_factory() as session:
        booking_id = book_tickets(session, buyer_id, event["id"], 4).id  # 6 seats left
    attempts = 8
    start_together = threading.Barrier(attempts)

    def try_to_cancel(_):
        with session_factory() as session:
            start_together.wait()
            try:
                cancel_booking(session, buyer_id, booking_id)
                return "cancelled"
            except BookingAlreadyCancelledError:
                return "already cancelled"

    with ThreadPoolExecutor(max_workers=attempts) as pool:
        results = list(pool.map(try_to_cancel, range(attempts)))

    assert results.count("cancelled") == 1
    assert results.count("already cancelled") == 7
    with session_factory() as session:
        assert session.get(Event, event["id"]).seats_available == 10  # 6 + 4, never 14+