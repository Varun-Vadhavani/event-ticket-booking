from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models.booking import Booking
from app.models.event import Event
from app.services.event_service import EventNotFoundError


class EventAlreadyStartedError(Exception):
    """Raised when someone tries to book an event whose start time has passed."""


class NotEnoughSeatsError(Exception):
    """Raised when fewer seats are available than the number of tickets requested."""

class BookingNotFoundError(Exception):
    """Raised when a booking doesn't exist or belongs to someone else (callers can't tell which)."""


class BookingAlreadyCancelledError(Exception):
    """Raised when a booking is cancelled a second time."""


def book_tickets(db: Session, user_id: int, event_id: int, tickets: int) -> Booking:
    """Book tickets, taking the seats and recording the booking in ONE transaction.

    The seats are taken with a single conditional UPDATE. The database checks 'enough seats'
    and subtracts them in the same step, so two people racing for the last seat can't both win.
    """
    now = datetime.now(timezone.utc)
    claim_seats = (
        update(Event)
        .where(
            Event.id == event_id,
            Event.starts_at > now,
            Event.seats_available >= tickets,
        )
        .values(seats_available=Event.seats_available - tickets)
        .returning(Event.ticket_price)
        .execution_options(synchronize_session=False)
    )
    ticket_price = db.execute(claim_seats).scalar_one_or_none()

    if ticket_price is None:
        _explain_refusal(db, event_id, now)

    booking = Booking(
        user_id=user_id,
        event_id=event_id,
        tickets=tickets,
        total_price=ticket_price * tickets,
        status="confirmed",
    )
    db.add(booking)
    db.commit()  # seats and booking become permanent together, or not at all
    db.refresh(booking)
    return booking


def _explain_refusal(db: Session, event_id: int, now: datetime) -> None:
    """The UPDATE matched nothing. Work out why, so the caller gets a precise error."""
    event = db.execute(
        select(Event.starts_at).where(Event.id == event_id)
    ).one_or_none()
    if event is None:
        raise EventNotFoundError(event_id)
    if event.starts_at <= now:
        raise EventAlreadyStartedError(event_id)
    raise NotEnoughSeatsError(event_id)

def list_user_bookings(db: Session, user_id: int) -> list[Booking]:
    """Every booking the user made, newest first, with each booking's event loaded in one query."""
    statement = (
        select(Booking)
        .where(Booking.user_id == user_id)
        .options(joinedload(Booking.event))
        .order_by(Booking.booked_at.desc(), Booking.id.desc())
    )
    return list(db.scalars(statement))

def cancel_booking(db: Session, user_id: int, booking_id: int) -> Booking:
    """Cancel the user's own booking and return its seats, in ONE transaction."""
    now = datetime.now(timezone.utc)

    # Filtering by user_id means other people's bookings look like they don't exist.
    booking = db.scalar(
        select(Booking)
        .where(Booking.id == booking_id, Booking.user_id == user_id)
        .options(joinedload(Booking.event))
    )
    if booking is None:
        raise BookingNotFoundError(booking_id)
    if booking.status == "cancelled":
        raise BookingAlreadyCancelledError(booking_id)
    if booking.event.starts_at <= now:
        raise EventAlreadyStartedError(booking.event_id)

    # Claim the cancellation: only one request can flip 'confirmed' to 'cancelled'. A request
    # that loses the race matches no row here, so it can't return the seats a second time.
    tickets = db.execute(
        update(Booking)
        .where(Booking.id == booking_id, Booking.status == "confirmed")
        .values(status="cancelled")
        .returning(Booking.tickets)
        .execution_options(synchronize_session=False)
    ).scalar_one_or_none()
    if tickets is None:
        db.rollback()
        raise BookingAlreadyCancelledError(booking_id)

    db.execute(
        update(Event)
        .where(Event.id == booking.event_id)
        .values(seats_available=Event.seats_available + tickets)
        .execution_options(synchronize_session=False)
    )
    db.commit()  # status change and returned seats become permanent together
    return _load_booking_with_event(db, booking_id)


def _load_booking_with_event(db: Session, booking_id: int) -> Booking:
    """Re-read a booking and its event from the database, so the response shows fresh values."""
    return db.scalar(
        select(Booking)
        .where(Booking.id == booking_id)
        .options(joinedload(Booking.event))
        .execution_options(populate_existing=True)
    )