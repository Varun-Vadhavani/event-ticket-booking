FRONTEND = "http://localhost:5173"
STRANGER = "https://evil.example"


def preflight(client, origin):
    """What a browser sends first, to ask: may this origin call POST with an Authorization header?"""
    return client.options(
        "/api/events",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )


def test_preflight_from_frontend_origin_is_allowed(client):
    response = preflight(client, FRONTEND)

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == FRONTEND
    assert "authorization" in response.headers["access-control-allow-headers"].lower()


def test_normal_request_from_frontend_origin_gets_cors_header(client):
    response = client.get("/health", headers={"Origin": FRONTEND})

    assert response.headers["access-control-allow-origin"] == FRONTEND


def test_preflight_from_unknown_origin_is_refused(client):
    response = preflight(client, STRANGER)

    assert response.status_code == 400
    assert "access-control-allow-origin" not in response.headers


def test_normal_request_from_unknown_origin_gets_no_cors_header(client):
    response = client.get("/health", headers={"Origin": STRANGER})

    assert "access-control-allow-origin" not in response.headers