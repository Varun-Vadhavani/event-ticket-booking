from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING


from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Numeric, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.event import Event

class Booking(Base):
    __tablename__ = "bookings"
    __table_args__ = (
        CheckConstraint("tickets >= 1", name="ck_bookings_tickets_positive"),
        CheckConstraint("status IN ('confirmed', 'cancelled')", name="ck_bookings_status_valid"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    event_id: Mapped[int] = mapped_column(ForeignKey("events.id"), index=True)
    tickets: Mapped[int]
    # Price at the time of booking x tickets. Later price edits never change old bookings.
    total_price: Mapped[Decimal] = mapped_column(Numeric(12, 2))
    booked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    status: Mapped[str] = mapped_column(String(20), default="confirmed")

    # Lets code write booking.event instead of querying the event separately.
    event: Mapped["Event"] = relationship()

    @property
    def can_cancel(self) -> bool:
        """True while the booking is confirmed and its event has not started yet.

        Defined once here so the list endpoint and the cancel endpoint share the same rule.
        """
        return self.status == "confirmed" and self.event.starts_at > datetime.now(timezone.utc)