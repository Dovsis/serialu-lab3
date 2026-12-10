from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Konfiguracija skaitoma is .env failo (arba aplinkos kintamuju)."""

    database_url: str

    # --- JWT ---
    secret_key: str                      # HS256 parasymo raktas (tik .env, ne Git)
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "serialu-api"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # --- Refresh cookie ---
    cookie_secure: bool = True

    model_config = SettingsConfigDict(env_file=".env")


settings = Settings()
