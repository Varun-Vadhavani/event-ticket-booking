from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Annotated

from app.database import get_db
from app.dependencies import require_admin, get_current_user
from app.models.user import User
from app.schemas.event import EventCreate, EventRead, EventSearchParams, EventUpdate, SeatsAdd
from app.services.event_service import EventCodeAlreadyExistsError, EventHasBookingsError, create_event, list_upcoming_events, search_upcoming_events, EventNotFoundError, update_event, delete_event, add_seats as add_event_seats

router = APIRouter(prefix="/api/events", tags=["events"])

@router.post("", response_model=EventRead, status_code=201)
def add_event(
    payload: EventCreate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    try:
        return create_event(db, payload)
    except EventCodeAlreadyExistsError:
        raise HTTPException(status_code=409, detail="Event code already exists")

@router.get("", response_model=list[EventRead])
def list_events(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return list_upcoming_events(db)

@router.get("/search", response_model=list[EventRead])
def search_events(
    filters: Annotated[EventSearchParams, Query()],
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    return search_upcoming_events(db, filters)

@router.put("/{event_id}", response_model=EventRead)
def edit_event(
    event_id: int,
    payload: EventUpdate,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    try:
        return update_event(db, event_id, payload)
    except EventNotFoundError:
        raise HTTPException(status_code=404, detail="Event not found")
    except EventCodeAlreadyExistsError:
        raise HTTPException(status_code=409, detail="Event code already exists")


@router.delete("/{event_id}", status_code=204)
def remove_event(
    event_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    try:
        delete_event(db, event_id)
    except EventNotFoundError:
        raise HTTPException(status_code=404, detail="Event not found")
    except EventHasBookingsError:
        raise HTTPException(status_code=409, detail="Event has bookings and cannot be deleted")

@router.post("/{event_id}/add-seats", response_model=EventRead)
def add_seats_to_event(
    event_id: int,
    payload: SeatsAdd,
    db: Session = Depends(get_db),
    _admin: User = Depends(require_admin),
):
    try:
        return add_event_seats(db, event_id, payload.seats)
    except EventNotFoundError:
        raise HTTPException(status_code=404, detail="Event not found")