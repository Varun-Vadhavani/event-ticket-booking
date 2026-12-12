from datetime import datetime, timedelta, timezone

import jwt

from app.config import settings
from app.security import create_access_token

def register_and_login(client) -> str:
    client.post(
        "/api/auth/register",
        json={"name": "Asha", "email": "asha@example.com", "password": "strongpass123"},
    )
    response = client.post(
        "/api/auth/login",
        json={"email": "asha@example.com", "password": "strongpass123"},
    )
    return response.json()["access_token"]

def test_me_returns_current_user_for_valid_token(client):
    token = register_and_login(client)

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json()["email"] == "asha@example.com"

def test_me_rejects_missing_token(client):
    response = client.get("/api/auth/me")

    assert response.status_code == 401

def test_me_rejects_garbage_token(client):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer not-a-real-token"})

    assert response.status_code == 401

def test_me_rejects_expired_token(client):
    register_and_login(client)
    expired = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) - timedelta(minutes=1)},
        settings.secret_key,
        algorithm=settings.jwt_algorithm,
    )

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired}"})

    assert response.status_code == 401

def test_me_rejects_token_signed_with_wrong_secret(client):
    register_and_login(client)
    forged = jwt.encode(
        {"sub": "1", "exp": datetime.now(timezone.utc) + timedelta(minutes=5)},
        "some-other-secret-key-that-is-long-enough",
        algorithm=settings.jwt_algorithm,
    )

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {forged}"})

    assert response.status_code == 401

def test_me_rejects_token_for_user_that_does_not_exist(client):
    token = create_access_token(user_id=9999)

    response = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 401