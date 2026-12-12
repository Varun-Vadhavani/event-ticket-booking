from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.database import Base, engine
from app.models import user  # noqa: F401 - register ORM models on Base.metadata
from app.routes import auth, events


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Ensure database tables exist on startup for local development."""
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(title="Event Ticket Booking API", lifespan=lifespan)
app.include_router(auth.router)
app.include_router(events.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}