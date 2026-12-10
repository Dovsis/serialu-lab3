from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str

    secret_key: str  # is .env arba Render aplinkos
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "serialu-api"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    cookie_secure: bool = True

    # Render: FastAPI servuoja ir React build'a
    frontend_dist: str | None = None

    model_config = SettingsConfigDict(env_file=".env")

    @field_validator("database_url")
    @classmethod
    def use_psycopg_driver(cls, url: str) -> str:
        # Render duoda postgresql://, SQLAlchemy reikia postgresql+psycopg://
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url


settings = Settings()
