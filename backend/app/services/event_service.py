from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from sqlalchemy import select, func

from app.models.event import Event
from app.schemas.event import EventCreate, EventSearchParams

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
    """Events that have not started yet, soonest first (id breaks ties so the order is stable)."""
    now = datetime.now(timezone.utc)
    statement = select(Event).where(Event.starts_at > now).order_by(Event.starts_at, Event.id)
    return list(db.scalars(statement))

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