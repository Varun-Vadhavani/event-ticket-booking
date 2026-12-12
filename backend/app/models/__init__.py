"""Import every model here so Base.metadata knows about all tables (Alembic relies on this)."""

from app.models.event import Event
from app.models.user import User
from app.models.booking import Booking

__all__ = ["Event", "User", "Booking"]