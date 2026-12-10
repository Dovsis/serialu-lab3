from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Konfiguracija skaitoma is .env failo (lokaliai) arba aplinkos kintamuju (Render)."""

    database_url: str

    # --- JWT ---
    secret_key: str                      # HS256 parasymo raktas (tik .env / Render, ne Git)
    jwt_algorithm: str = "HS256"
    jwt_issuer: str = "serialu-api"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    # --- Refresh cookie ---
    cookie_secure: bool = True

    # --- Sukompiliuotas React (npm run build) ---
    # Nustatytas (Docker / Render) -> FastAPI servuoja ir svetaine, ir API vienu adresu.
    # Lokaliai nenustatomas - React paleidziamas atskirai per "npm run dev".
    frontend_dist: str | None = None

    model_config = SettingsConfigDict(env_file=".env")

    @field_validator("database_url")
    @classmethod
    def use_psycopg_driver(cls, url: str) -> str:
        # Render duoda "postgresql://..." (arba "postgres://..."), o SQLAlchemy
        # turi zinoti, kad naudojam psycopg 3 tvarkykle: "postgresql+psycopg://..."
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+psycopg://" + url[len(prefix):]
        return url


settings = Settings()
