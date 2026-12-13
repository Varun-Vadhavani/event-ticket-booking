# EventPass: Event Ticket Booking System

A full-stack event ticket booking application, built as a test-driven development (TDD) kata. Users register, search upcoming events, book tickets and cancel their bookings. Admins manage events and seat inventory.

## Live demo

- **App:** https://kata-eventpass-system.vercel.app
- **API docs:** https://event-ticket-booking-i9l7.onrender.com/docs

The backend runs on a free plan and sleeps when idle, so the first request may take about a minute. Register a new account to try the user features.

Hosted on Vercel (frontend), Render (backend) and Neon (PostgreSQL).

## Features

**Users**
- Register and log in (JWT authentication)
- Browse upcoming events
- Search by name, venue, category, date range and price range
- Book tickets and cancel bookings before the event starts

**Admins**
- Create, edit and delete events
- Add seats to an event

**Business rules**
- Event codes are unique and case-insensitive
- Ticket count must be a whole number, at least 1, and no more than the seats available
- Past events cannot be booked
- The total price is fixed at the time of booking
- Only the owner can cancel a booking, once, before the event starts. The seats are returned
- Seats are claimed with a single conditional database update, to prevent overselling
- An event with any booking (including cancelled ones) cannot be deleted, to keep booking history

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python, FastAPI, SQLAlchemy, Alembic |
| Database | PostgreSQL 16 (Docker) |
| Authentication | JWT, Argon2 password hashing |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Tests | pytest, Vitest, React Testing Library |

## Project structure

```
backend/     FastAPI app (routes, services, models, schemas), migrations, tests
frontend/    React single-page app
db/          Creates the test database on first start
prompts/     AI chat history
docs/        Screenshots
```

## Setup

### Prerequisites
- Docker with Docker Compose
- Python 3.10 or newer (tested on 3.12)
- Node.js 22.13 or newer

### 1. Start the database

From the project root:

```bash
docker compose up -d
```

PostgreSQL listens on port **5433**. The `booking_dev` and `booking_test` databases are created on first start.

### 2. Configure the backend

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env`:

```
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-strong-password
SECRET_KEY=paste-a-long-random-value
```

Generate a secret key with:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

### 3. Run the backend

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
alembic upgrade head             # create the tables
python -m app.seed               # create the admin account
fastapi dev app/main.py
```

- API: http://localhost:8000
- Interactive API docs: http://localhost:8000/docs

### 4. Run the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. To use a different API address, set `VITE_API_BASE_URL`.

### Admin access

Sign in with `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Registration always creates a normal user. If the admin email was already registered, the seed script promotes that account and keeps its existing password.

## API endpoints

| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/auth/me` | User |
| GET | `/api/events` | User |
| GET | `/api/events/search` | User |
| POST | `/api/events` | Admin |
| PUT | `/api/events/{id}` | Admin |
| DELETE | `/api/events/{id}` | Admin |
| POST | `/api/events/{id}/add-seats` | Admin |
| POST | `/api/events/{id}/book` | User |
| GET | `/api/bookings/me` | User |
| POST | `/api/bookings/{id}/cancel` | Booking owner |
| GET | `/health` | Public |

## Screenshots

### Login and registration
![Login](docs/screenshots/login.png)
![Register](docs/screenshots/register.png)

### Events and booking
![Events dashboard](docs/screenshots/events.png)
![Booking dialog](docs/screenshots/booking.png)

### My bookings
![My bookings](docs/screenshots/my-bookings.png)

### Admin
![Admin panel](docs/screenshots/admin.png)

## Running the tests

The database must be running. Backend tests use `booking_test`, so your development data is not touched.

```bash
cd backend
python -m pytest --cov=app --cov-report=term-missing
```

```bash
cd frontend
npm test
```

## Test report

| Suite | Result | Coverage |
|---|---|---|
| Backend (pytest) | 115 passed | 98% |
| Frontend (Vitest) | 62 passed | Not measured |

Full output: [test-report.txt](test-report.txt)

## My AI Usage

### Tools used
- **Claude (Anthropic)**
- **Antigravity (Google Gemini)**
- **ChatGPT (OpenAI)**

### How I used them
- Reviewed the project against the assessment requirements and ran the test suites
- Got guidance on admin setup, the role of Docker and viewing data in pgAdmin
- Got sample code and a test for a light/dark mode toggle
- Drafted this README
- Helped to build backend tests and follow TDD specific practices
- Build frontend design and made decisions regarding integration
- Got a bigger picture and solved challenged like race conditions using AI tools

### Reflection
- Helped me to solve business reuirements
- AI tools helped me to achieve TDD based requirements and test all the cases and files before making other decisions
- AI did well in generating code and debugging of the errors I encountere with configurations
- I had to check for the testing cases to have idea that it is covering all the required cases

The chat history is in the [`prompts/`](prompts/) folder.