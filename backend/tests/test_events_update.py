from decimal import Decimal

import pytest

from tests.factories import days_from_now, valid_event


def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()


def update_payload(**overrides):
    """Everything PUT accepts: the editable details, without seats."""
    payload = valid_event()
    payload.pop("seats_available")
    payload.update(overrides)
    return payload


def test_admin_can_update_event(client, admin_headers):
    event = add_event(client, admin_headers)
    changes = update_payload(
        name="Rock Night Reloaded",
        venue="Grand Hall",
        category="theatre",
        ticket_price="40.00",
        starts_at=days_from_now(45),
    )

    response = client.put(f"/api/events/{event['id']}", json=changes, headers=admin_headers)

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == event["id"]
    assert body["name"] == "Rock Night Reloaded"
    assert body["venue"] == "Grand Hall"
    assert body["category"] == "theatre"
    assert Decimal(body["ticket_price"]) == Decimal("40.00")
    # The change is saved, not just echoed back.
    listing = client.get("/api/events", headers=admin_headers).json()
    assert listing[0]["name"] == "Rock Night Reloaded"


def test_update_ignores_seats_sent_by_client(client, admin_headers):
    event = add_event(client, admin_headers, seats_available=100)

    response = client.put(
        f"/api/events/{event['id']}",
        json=update_payload() | {"seats_available": 5},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["seats_available"] == 100


def test_regular_user_cannot_update_event(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)

    response = client.put(
        f"/api/events/{event['id']}", json=update_payload(), headers=user_headers
    )

    assert response.status_code == 403


def test_anonymous_cannot_update_event(client, admin_headers):
    event = add_event(client, admin_headers)

    response = client.put(f"/api/events/{event['id']}", json=update_payload())

    assert response.status_code == 401


def test_update_unknown_event_returns_404(client, admin_headers):
    response = client.put("/api/events/9999", json=update_payload(), headers=admin_headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_update_rejects_code_used_by_another_event(client, admin_headers):
    add_event(client, admin_headers, event_code="TAKEN")
    other = add_event(client, admin_headers, event_code="OTHER")

    response = client.put(
        f"/api/events/{other['id']}",
        json=update_payload(event_code="taken"),
        headers=admin_headers,
    )

    assert response.status_code == 409


def test_update_can_keep_the_events_own_code(client, admin_headers):
    event = add_event(client, admin_headers, event_code="CONC-001")

    response = client.put(
        f"/api/events/{event['id']}",
        json=update_payload(event_code="conc-001", name="Renamed"),
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["event_code"] == "CONC-001"


@pytest.mark.parametrize(
    "bad_fields",
    [
        {"ticket_price": "-5.00"},
        {"starts_at": "2030-01-01T18:00:00"},  # no timezone
        {"name": ""},
        {"event_code": ""},
    ],
)
def test_update_rejects_invalid_details(client, admin_headers, bad_fields):
    event = add_event(client, admin_headers)

    response = client.put(
        f"/api/events/{event['id']}",
        json=update_payload(**bad_fields),
        headers=admin_headers,
    )

    assert response.status_code == 422