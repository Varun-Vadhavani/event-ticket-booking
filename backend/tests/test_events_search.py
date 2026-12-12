import pytest

from tests.factories import days_from_now, valid_event

def seed_catalog(client, headers):
    """Three upcoming events that differ in name, venue, category, date and price."""
    events = [
        valid_event(event_code="ROCK", name="Rock Night", venue="City Arena",
                    category="concert", ticket_price="25.00", starts_at=days_from_now(5)),
        valid_event(event_code="JAZZ", name="Jazz Evening", venue="Blue Note Club",
                    category="concert", ticket_price="60.00", starts_at=days_from_now(10)),
        valid_event(event_code="PYCON", name="Python Conference", venue="Convention Centre",
                    category="conference", ticket_price="100.00", starts_at=days_from_now(20)),
    ]
    for event in events:
        assert client.post("/api/events", json=event, headers=headers).status_code == 201

def search(client, headers, **params):
    return client.get("/api/events/search", params=params, headers=headers)


def codes(response):
    return [event["event_code"] for event in response.json()]

def test_search_without_filters_returns_all_upcoming_events(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    response = search(client, user_headers)

    assert response.status_code == 200
    assert codes(response) == ["ROCK", "JAZZ", "PYCON"]

def test_search_by_name_is_partial_and_case_insensitive(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    assert codes(search(client, user_headers, name="jazz")) == ["JAZZ"]
    assert codes(search(client, user_headers, name="NIGHT")) == ["ROCK"]

def test_search_by_venue_is_partial_and_case_insensitive(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    assert codes(search(client, user_headers, venue="arena")) == ["ROCK"]

def test_search_by_category_matches_exactly_ignoring_case(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    assert codes(search(client, user_headers, category="CONCERT")) == ["ROCK", "JAZZ"]
    assert codes(search(client, user_headers, category="conc")) == []

def test_search_by_date_range(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    response = search(
        client, user_headers, date_from=days_from_now(7), date_to=days_from_now(15)
    )

    assert codes(response) == ["JAZZ"]

def test_search_by_price_range_is_inclusive(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    response = search(client, user_headers, min_price="25", max_price="60")

    assert codes(response) == ["ROCK", "JAZZ"]

def test_search_combines_filters_with_and(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    response = search(client, user_headers, category="concert", max_price="30")

    assert codes(response) == ["ROCK"]

def test_search_never_returns_past_events(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)
    client.post(
        "/api/events",
        json=valid_event(event_code="OLD", name="Rock Revival", starts_at=days_from_now(-3)),
        headers=admin_headers,
    )

    assert codes(search(client, user_headers, name="rock")) == ["ROCK"]

def test_search_treats_percent_sign_as_plain_text(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    assert codes(search(client, user_headers, name="%")) == []

def test_search_with_no_match_returns_empty_list(client, admin_headers, user_headers):
    seed_catalog(client, admin_headers)

    response = search(client, user_headers, name="nonexistent")

    assert response.status_code == 200
    assert response.json() == []

@pytest.mark.parametrize(
    "bad_params",
    [
        {"min_price": "50", "max_price": "10"},
        {"date_from": days_from_now(10), "date_to": days_from_now(5)},
        {"min_price": "-1"},
    ],
)
def test_search_rejects_invalid_filters(client, user_headers, bad_params):
    response = search(client, user_headers, **bad_params)

    assert response.status_code == 422

def test_search_requires_authentication(client):
    response = client.get("/api/events/search")

    assert response.status_code == 401