from sqlalchemy import Engine, create_engine

def create_db_engine(url: str) -> Engine:
    """Build a SQLAlchemy engine. The URL is a parameter so tests can use a separate database."""
    return create_engine(url)