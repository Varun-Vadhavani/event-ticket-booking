import pytest
from sqlalchemy import func, select

from app.models.user import User
from app.seed import create_admin
from app.security import verify_password
from tests.factories import valid_event


def count_users(session_factory) -> int:
    with session_factory() as session:
        return session.scalar(select(func.count()).select_from(User))


def test_create_admin_makes_an_admin_with_a_hashed_password(session_factory):
    with session_factory() as session:
        admin = create_admin(session, "Boss@Example.com", "strongpass123", name="Boss")

        assert admin.role == "admin"
        assert admin.email == "boss@example.com"  # stored lowercase, like registration
        assert admin.password_hash != "strongpass123"
        assert verify_password("strongpass123", admin.password_hash)


def test_running_twice_does_not_create_a_second_user(session_factory):
    with session_factory() as session:
        create_admin(session, "boss@example.com", "strongpass123")
        create_admin(session, "boss@example.com", "strongpass123")

    assert count_users(session_factory) == 1


def test_existing_user_is_promoted_and_keeps_their_password(client, make_user, session_factory):
    make_user("asha@example.com")  # a regular user whose password is "strongpass123"

    with session_factory() as session:
        admin = create_admin(session, "asha@example.com", "a-different-password")

        assert admin.role == "admin"
    login = client.post(
        "/api/auth/login", json={"email": "asha@example.com", "password": "strongpass123"}
    )
    assert login.status_code == 200
    assert count_users(session_factory) == 1


def test_seeded_admin_can_log_in_and_use_admin_endpoints(client, session_factory):
    with session_factory() as session:
        create_admin(session, "boss@example.com", "strongpass123")
    token = client.post(
        "/api/auth/login", json={"email": "boss@example.com", "password": "strongpass123"}
    ).json()["access_token"]

    response = client.post(
        "/api/events", json=valid_event(), headers={"Authorization": f"Bearer {token}"}
    )

    assert response.status_code == 201


@pytest.mark.parametrize(
    "email, password",
    [
        ("boss@example.com", "short"),
        ("not-an-email", "strongpass123"),
    ],
)
def test_invalid_input_is_rejected_and_nothing_is_saved(session_factory, email, password):
    with session_factory() as session:
        with pytest.raises(ValueError):
            create_admin(session, email, password)

    assert count_users(session_factory) == 0