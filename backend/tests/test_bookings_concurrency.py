import threading
from concurrent.futures import ThreadPoolExecutor

from app.models.event import Event
from app.services.booking_service import NotEnoughSeatsError, book_tickets
from tests.factories import valid_event


def test_simultaneous_bookings_never_oversell(
    client, admin_headers, make_user, session_factory
):
    event = client.post(
        "/api/events", json=valid_event(seats_available=5), headers=admin_headers
    ).json()
    buyer_id = make_user("buyer@example.com")
    attempts = 12
    start_together = threading.Barrier(attempts)

    def try_to_book(_):
        with session_factory() as session:  # each thread gets its own session
            start_together.wait()  # release every thread at the same moment
            try:
                book_tickets(session, buyer_id, event["id"], 1)
                return "booked"
            except NotEnoughSeatsError:
                return "sold out"

    with ThreadPoolExecutor(max_workers=attempts) as pool:
        results = list(pool.map(try_to_book, range(attempts)))

    assert results.count("booked") == 5
    assert results.count("sold out") == 7
    with session_factory() as session:
        assert session.get(Event, event["id"]).seats_available == 0