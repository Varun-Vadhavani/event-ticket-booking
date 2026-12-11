from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    """App configuration. Values can be overridden by environment variables or a .env file."""

    database_url: str = "postgresql+psycopg://booking:booking@localhost:5433/booking_dev"
    test_database_url: str = "postgresql+psycopg://booking:booking@localhost:5433/booking_test"

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()