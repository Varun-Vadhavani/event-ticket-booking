def test_register_creates_user(client):
    response = client.post(
        "/api/auth/register",
        json={"name": "Asha", "email": "asha@example.com", "password": "strongpass123"},
    )

    assert response.status_code == 201
    body = response.json()
    assert body["email"] == "asha@example.com"
    assert body["role"] == "user"
    assert "id" in body
    assert "password" not in body
    assert "password_hash" not in body

def test_register_ignores_role_sent_by_client(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Sneaky",
            "email": "sneaky@example.com",
            "password": "strongpass123",
            "role": "admin",
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "user"

def test_register_rejects_duplicate_email(client):
    payload = {"name": "Asha", "email": "asha@example.com", "password": "strongpass123"}
    client.post("/api/auth/register", json=payload)

    response = client.post("/api/auth/register", json=payload)

    assert response.status_code == 409

def test_register_treats_email_case_insensitively(client):
    client.post(
        "/api/auth/register",
        json={"name": "Asha", "email": "asha@example.com", "password": "strongpass123"},
    )

    response = client.post(
        "/api/auth/register",
        json={"name": "Asha 2", "email": "ASHA@example.com", "password": "strongpass123"},
    )

    assert response.status_code == 409