from fastapi import FastAPI

from app.routes import auth

app = FastAPI(title="Event Ticket Booking API")
app.include_router(auth.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}