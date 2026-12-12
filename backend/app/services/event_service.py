from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from datetime import datetime, timezone

from sqlalchemy import select

from app.models.event import Event
from app.schemas.event import EventCreate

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