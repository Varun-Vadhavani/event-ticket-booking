from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from sqlalchemy import select, func, update

from app.models.event import Event
from app.schemas.event import EventCreate, EventSearchParams, EventUpdate

class EventCodeAlreadyExistsError(Exception):
    """Raised when an event code is already used by another event."""

def create_event(db: Session, payload: EventCreate) -> Event:
    """Create an event. Codes are stored uppercase, so 'a-1' and 'A-1' are the same code."""
    event = Event(
        **payload.model_dump(exclude={"event_code"}),
        event_code=payload.event_code.upper(),
    )
    db.add(event)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EventCodeAlreadyExistsError(payload.event_code)
    db.refresh(event)
    return event

def list_upcoming_events(db: Session) -> list[Event]:
    """All upcoming events: a search with no filters."""
    return search_upcoming_events(db, EventSearchParams())

def search_upcoming_events(db: Session, filters: EventSearchParams) -> list[Event]:
    """Upcoming events matching every filter given, soonest first."""
    now = datetime.now(timezone.utc)
    statement = select(Event).where(Event.starts_at > now)

    # autoescape=True makes '%' and '_' in user input match literally instead of acting as wildcards.
    if filters.name:
        statement = statement.where(Event.name.icontains(filters.name, autoescape=True))
    if filters.venue:
        statement = statement.where(Event.venue.icontains(filters.venue, autoescape=True))
    if filters.category:
        statement = statement.where(func.lower(Event.category) == filters.category.lower())
    if filters.date_from is not None:
        statement = statement.where(Event.starts_at >= filters.date_from)
    if filters.date_to is not None:
        statement = statement.where(Event.starts_at <= filters.date_to)
    if filters.min_price is not None:
        statement = statement.where(Event.ticket_price >= filters.min_price)
    if filters.max_price is not None:
        statement = statement.where(Event.ticket_price <= filters.max_price)

    return list(db.scalars(statement.order_by(Event.starts_at, Event.id)))

class EventNotFoundError(Exception):
    """Raised when an event id does not exist."""


def update_event(db: Session, event_id: int, payload: EventUpdate) -> Event:
    """Replace an event's editable details. Seats are deliberately not touched here."""
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError(event_id)

    for field, value in payload.model_dump(exclude={"event_code"}).items():
        setattr(event, field, value)
    event.event_code = payload.event_code.upper()

    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EventCodeAlreadyExistsError(payload.event_code)
    db.refresh(event)
    return event

class EventHasBookingsError(Exception):
    """Raised when an admin tries to delete an event that still has bookings."""

def delete_event(db: Session, event_id: int) -> None:
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFoundError(event_id)
    db.delete(event)
    try:
        db.commit()
    except IntegrityError:
        # The bookings foreign key refused the delete. The database is the source of truth.
        db.rollback()
        raise EventHasBookingsError(event_id)

def add_seats(db: Session, event_id: int, seats: int) -> Event:
    """Add seats to an event with one atomic UPDATE.

    The database does 'seats_available + n' itself, so this can't lose seats to a booking
    or another admin acting at the same moment, which read-then-write in Python could.
    """
    updated_id = db.execute(
        update(Event)
        .where(Event.id == event_id)
        .values(seats_available=Event.seats_available + seats)
        .returning(Event.id)
        .execution_options(synchronize_session=False)
    ).scalar_one_or_none()
    if updated_id is None:
        raise EventNotFoundError(event_id)
    db.commit()
    # Re-read, because the UPDATE changed the row behind the ORM's back.
    return db.scalar(
        select(Event).where(Event.id == event_id).execution_options(populate_existing=True)
    )