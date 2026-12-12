from datetime import datetime
from decimal import Decimal
from app.schemas.event import EventRead

from pydantic import BaseModel, ConfigDict, Field, StrictInt


class BookingCreate(BaseModel):
    # StrictInt rejects 1.5, "2" and true, so only a real whole number is accepted.
    tickets: StrictInt = Field(ge=1)


class BookingRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: Decimal
    booked_at: datetime
    status: str

class BookingDetail(BookingRead):
    """A booking together with its event and whether it can still be cancelled."""

    event: EventRead
    can_cancel: bool