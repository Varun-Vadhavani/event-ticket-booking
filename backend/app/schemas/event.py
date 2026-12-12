from datetime import datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StrictInt,
    StringConstraints,
    model_validator,
)

# PostgreSQL INTEGER overflows near 2.1 billion. This cap keeps us far away from that.
MAX_SEATS = 1_000_000

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Code = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]

class EventRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    starts_at: datetime
    ticket_price: Decimal
    seats_available: int

class EventSearchParams(BaseModel):
    """Optional filters for searching upcoming events. Missing or blank filters are ignored."""

    name: str | None = None
    venue: str | None = None
    category: str | None = None
    date_from: AwareDatetime | None = None
    date_to: AwareDatetime | None = None
    min_price: Decimal | None = Field(default=None, ge=0)
    max_price: Decimal | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def check_ranges(self):
        """Reject ranges that can never match, instead of silently returning nothing."""
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from must not be after date_to")
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price must not be greater than max_price")
        return self

class EventDetails(BaseModel):
    """The details an admin can set on an event. Seats are handled separately."""

    event_code: Code
    name: Name
    venue: Name
    category: Code
    starts_at: AwareDatetime  # must include a timezone offset
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)


class EventCreate(EventDetails):
    """A new event also starts with a number of seats."""

    seats_available: StrictInt = Field(ge=0, le=MAX_SEATS)


class EventUpdate(EventDetails):
    """Payload for PUT: replaces the editable details. Seats change only through add-seats."""

class SeatsAdd(BaseModel):
    """Payload for add-seats: how many seats to add to an event."""

    seats: StrictInt = Field(ge=1, le=MAX_SEATS)