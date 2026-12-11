from sqlalchemy import text

from app.config import settings
from app.database import create_db_engine

def test_can_connect_to_test_database():
    engine = create_db_engine(settings.test_database_url)

    with engine.connect() as connection:
        result = connection.execute(text("SELECT 1"))

        assert result.scalar() == 1