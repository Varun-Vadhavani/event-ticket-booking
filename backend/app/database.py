from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings


class Base(DeclarativeBase):
    """Parent class for all database models."""


def create_db_engine(url: str) -> Engine:
    """Build a SQLAlchemy engine. The URL is a parameter so tests can use a separate database."""
    return create_engine(url, pool_pre_ping=True)


engine = create_db_engine(settings.database_url)
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


def get_db():
    """FastAPI dependency: gives each request its own session and closes it afterwards."""
    with SessionLocal() as session:
        yield session