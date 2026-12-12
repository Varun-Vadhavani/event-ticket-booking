from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.booking import BookingCreate, BookingRead, BookingDetail
from app.services.booking_service import (
    EventAlreadyStartedError,
    NotEnoughSeatsError,
    book_tickets,
    list_user_bookings,
    cancel_booking,
    BookingNotFoundError,
    BookingAlreadyCancelledError,
)
from app.services.event_service import EventNotFoundError

router = APIRouter(prefix="/api", tags=["bookings"])


@router.post("/events/{event_id}/book", response_model=BookingRead, status_code=201)
def book_event(
    event_id: int,
    payload: BookingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return book_tickets(db, current_user.id, event_id, payload.tickets)
    except EventNotFoundError:
        raise HTTPException(status_code=404, detail="Event not found")
    except EventAlreadyStartedError:
        raise HTTPException(status_code=409, detail="Event has already started")
    except NotEnoughSeatsError:
        raise HTTPException(status_code=409, detail="Not enough seats available")

@router.get("/bookings/me", response_model=list[BookingDetail])
def read_my_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_user_bookings(db, current_user.id)

@router.post("/bookings/{booking_id}/cancel", response_model=BookingDetail)
def cancel_user_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return cancel_booking(db, current_user.id, booking_id)
    except BookingNotFoundError:
        raise HTTPException(status_code=404, detail="Booking not found")
    except BookingAlreadyCancelledError:
        raise HTTPException(status_code=409, detail="Booking is already cancelled")
    except EventAlreadyStartedError:
        raise HTTPException(status_code=409, detail="Event has already started")