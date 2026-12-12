import jwt

from app.config import settings

CREDENTIALS = {"name": "Asha", "email": "asha@example.com", "password": "strongpass123"}

def register_asha(client):
    return client.post("/api/auth/register", json=CREDENTIALS)

def test_login_returns_token_for_valid_credentials(client):
    user_id = register_asha(client).json()["id"]

    response = client.post(
        "/api/auth/login",
        json={"email": "asha@example.com", "password": "strongpass123"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    claims = jwt.decode(
        body["access_token"], settings.secret_key, algorithms=[settings.jwt_algorithm]
    )
    assert claims["sub"] == str(user_id)

def test_login_rejects_wrong_password(client):
    register_asha(client)

    response = client.post(
        "/api/auth/login",
        json={"email": "asha@example.com", "password": "wrong-password"},
    )

    assert response.status_code == 401

def test_login_rejects_unknown_email_with_same_message(client):
    register_asha(client)
    wrong_password = client.post(
        "/api/auth/login",
        json={"email": "asha@example.com", "password": "wrong-password"},
    )

    unknown_email = client.post(
        "/api/auth/login",
        json={"email": "nobody@example.com", "password": "strongpass123"},
    )

    assert unknown_email.status_code == 401
    assert unknown_email.json() == wrong_password.json()

def test_login_accepts_email_in_any_case(client):
    register_asha(client)

    response = client.post(
        "/api/auth/login",
        json={"email": "ASHA@example.com", "password": "strongpass123"},
    )

    assert response.status_code == 200