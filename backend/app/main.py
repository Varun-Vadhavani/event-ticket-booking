from fastapi import FastAPI

from app.routes import auth, events, bookings

app = FastAPI(title="Event Ticket Booking API")
app.include_router(auth.router)
app.include_router(events.router)
app.include_router(bookings.router)

@app.get("/health")
def health_check():
    return {"status": "ok"}