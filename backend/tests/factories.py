from datetime import datetime, timedelta, timezone


def days_from_now(days: int) -> str:
    """An ISO timestamp (with timezone) the given number of days from now. Negative means past."""
    return (datetime.now(timezone.utc) + timedelta(days=days)).isoformat()


def valid_event(**overrides):
    """A valid event payload. Pass keyword arguments to change specific fields."""
    event = {
        "event_code": "CONC-001",
        "name": "Rock Night",
        "venue": "City Arena",
        "category": "concert",
        "starts_at": days_from_now(30),
        "ticket_price": "25.00",
        "seats_available": 100,
    }
    event.update(overrides)
    return event