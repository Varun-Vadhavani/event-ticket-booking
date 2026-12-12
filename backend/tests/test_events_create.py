from decimal import Decimal
from datetime import datetime, timedelta, timezone

import pytest

from tests.factories import valid_event

def valid_event(**overrides):
    event = {
        "event_code": "CONC-001",
        "name": "Rock Night",
        "venue": "City Arena",
        "category": "concert",
        "starts_at": (datetime.now(timezone.utc) + timedelta(days=30)).isoformat(),
        "ticket_price": "25.00",
        "seats_available": 100,
    }
    event.update(overrides)
    return event

def test_admin_can_create_event(client, admin_headers):
    response = client.post("/api/events", json=valid_event(), headers=admin_headers)

    assert response.status_code == 201
    body = response.json()
    assert body["event_code"] == "CONC-001"
    assert body["name"] == "Rock Night"
    assert body["venue"] == "City Arena"
    assert body["category"] == "concert"
    assert Decimal(body["ticket_price"]) == Decimal("25.00")
    assert body["seats_available"] == 100
    assert "id" in body

def test_regular_user_cannot_create_event(client, user_headers):
    response = client.post("/api/events", json=valid_event(), headers=user_headers)

    assert response.status_code == 403

def test_anonymous_cannot_create_event(client):
    response = client.post("/api/events", json=valid_event())

    assert response.status_code == 401

def test_duplicate_event_code_is_rejected(client, admin_headers):
    client.post("/api/events", json=valid_event(), headers=admin_headers)

    response = client.post(
        "/api/events", json=valid_event(name="Another Show"), headers=admin_headers
    )

    assert response.status_code == 409

def test_event_code_uniqueness_ignores_case(client, admin_headers):
    client.post("/api/events", json=valid_event(event_code="conc-001"), headers=admin_headers)

    response = client.post(
        "/api/events", json=valid_event(event_code="CONC-001"), headers=admin_headers
    )

    assert response.status_code == 409

@pytest.mark.parametrize(
    "bad_fields",
    [
        {"ticket_price": "-5.00"},
        {"seats_available": -1},
        {"starts_at": "2030-01-01T18:00:00"},  # no timezone, so the moment is ambiguous
        {"name": ""},
        {"seats_available": 10_000_000_000},
    ],
)
def test_invalid_event_is_rejected(client, admin_headers, bad_fields):
    response = client.post("/api/events", json=valid_event(**bad_fields), headers=admin_headers)

    assert response.status_code == 422