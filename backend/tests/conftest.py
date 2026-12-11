import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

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