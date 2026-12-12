from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    """App configuration. Values can be overridden by environment variables or a .env file."""

    database_url: str = "postgresql+psycopg://booking:booking@localhost:5433/booking_dev"
    test_database_url: str = "postgresql+psycopg://booking:booking@localhost:5433/booking_test"
    secret_key: str = "dev-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    admin_email: str | None = None
    admin_password: str | None = None
    # Origins (frontend addresses) allowed to call this API from a browser.
    cors_origins: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()