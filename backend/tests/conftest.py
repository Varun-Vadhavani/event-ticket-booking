import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker
from app.models.user import User
from app.security import create_access_token, hash_password

from app.config import settings
from app.database import Base, create_db_engine, get_db
from app.main import app

test_engine = create_db_engine(settings.test_database_url)
TestingSession = sessionmaker(bind=test_engine, expire_on_commit=False)

@pytest.fixture(autouse=True)
def reset_database():
    """Start every test with empty tables, so tests can't affect each other."""
    Base.metadata.drop_all(test_engine)
    Base.metadata.create_all(test_engine)
    yield

@pytest.fixture
def client():
    """A test client whose requests use the test database instead of the dev one."""

    def override_get_db():
        with TestingSession() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield TestClient(app)
    app.dependency_overrides.clear()

@pytest.fixture
def make_user():
    """Insert a user straight into the test database and return their id."""

    def _make(email: str, role: str = "user") -> int:
        with TestingSession() as session:
            user = User(
                name=email.split("@")[0],
                email=email,
                password_hash=hash_password("strongpass123"),
                role=role,
            )
            session.add(user)
            session.commit()
            return user.id

    return _make

@pytest.fixture
def admin_headers(make_user):
    user_id = make_user("admin@example.com", role="admin")
    return {"Authorization": f"Bearer {create_access_token(user_id)}"}

@pytest.fixture
def user_headers(make_user):
    user_id = make_user("user@example.com")
    return {"Authorization": f"Bearer {create_access_token(user_id)}"}

@pytest.fixture
def session_factory():
    """Opens sessions on the test database, for tests that need to talk to it directly."""
    return TestingSession