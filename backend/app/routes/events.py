from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from typing import Annotated

from app.database import get_db
from app.dependencies import require_admin, get_current_user
from app.models.user import User
from app.schemas.event import EventCreate, EventRead, EventSearchParams
from app.services.event_service import EventCodeAlreadyExistsError, create_event, list_upcoming_events, search_upcoming_events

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