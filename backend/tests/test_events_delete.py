from tests.factories import valid_event


def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()


def test_admin_can_delete_event(client, admin_headers):
    event = add_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 204
    assert client.get("/api/events", headers=admin_headers).json() == []


def test_delete_unknown_event_returns_404(client, admin_headers):
    response = client.delete("/api/events/9999", headers=admin_headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Event not found"


def test_regular_user_cannot_delete_event(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=user_headers)

    assert response.status_code == 403


def test_anonymous_cannot_delete_event(client, admin_headers):
    event = add_event(client, admin_headers)

    response = client.delete(f"/api/events/{event['id']}")

    assert response.status_code == 401

def test_cannot_delete_event_that_has_bookings(client, admin_headers, user_headers):
    event = add_event(client, admin_headers)
    client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=user_headers)

    response = client.delete(f"/api/events/{event['id']}", headers=admin_headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Event has bookings and cannot be deleted"
    remaining = client.get("/api/events", headers=admin_headers).json()
    assert [listed["id"] for listed in remaining] == [event["id"]]