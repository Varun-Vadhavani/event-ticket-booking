from tests.factories import days_from_now, valid_event

def add_event(client, headers, **overrides):
    response = client.post("/api/events", json=valid_event(**overrides), headers=headers)
    assert response.status_code == 201
    return response.json()

def test_list_returns_upcoming_events_soonest_first(client, admin_headers, user_headers):
    later = add_event(client, admin_headers, event_code="LATER", starts_at=days_from_now(10))
    sooner = add_event(client, admin_headers, event_code="SOONER", starts_at=days_from_now(2))

    response = client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    assert [event["id"] for event in response.json()] == [sooner["id"], later["id"]]

def test_list_excludes_events_that_already_started(client, admin_headers, user_headers):
    add_event(client, admin_headers, event_code="PAST", starts_at=days_from_now(-1))
    add_event(client, admin_headers, event_code="FUTURE", starts_at=days_from_now(1))

    response = client.get("/api/events", headers=user_headers)

    assert [event["event_code"] for event in response.json()] == ["FUTURE"]

def test_list_includes_sold_out_events(client, admin_headers, user_headers):
    add_event(client, admin_headers, event_code="FULL", seats_available=0)

    response = client.get("/api/events", headers=user_headers)

    assert len(response.json()) == 1
    assert response.json()[0]["seats_available"] == 0

def test_list_is_empty_when_there_are_no_events(client, user_headers):
    response = client.get("/api/events", headers=user_headers)

    assert response.status_code == 200
    assert response.json() == []


def test_list_requires_authentication(client):
    response = client.get("/api/events")

    assert response.status_code == 401