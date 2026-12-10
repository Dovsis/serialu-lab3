"""
Pydantic schemos - API ivesties (request body) ir isvesties (response) formatai.

  *Create  - ka klientas siuncia kurdamas resursa (POST)
  *Update  - ka klientas siuncia atnaujindamas resursa (PUT)
  *Read    - ka API grazina klientui (su hypermedia nuorodomis "_links")

Jei ivestis neatitinka schemos, FastAPI automatiskai grazina 422.
"""
from datetime import date, datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator

API = "/api"

# PostgreSQL INTEGER riba. Didesni ID negali egzistuoti DB -> 404 / 422, o ne 500.
MAX_ID = 2_147_483_647


# ---------------------------------------------------------------- Bendra
class InputModel(BaseModel):
    """
    Bazine klase visoms ivesties schemoms:
      extra="forbid"            - nezinomi laukai -> 422 (pvz. {"titel": "..."})
      str_strip_whitespace=True - "  Dark  " -> "Dark"
      NUL simbolis (\\u0000)     - PostgreSQL jo nepriima, todel atmetam is anksto -> 422
    """

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("*", mode="after")
    @classmethod
    def no_nul_characters(cls, value):
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("NUL character is not allowed")
        return value


# Isvesties schemos skaitomos tiesiai is SQLAlchemy objektu
OUTPUT_CONFIG = ConfigDict(from_attributes=True)


class Link(BaseModel):
    href: str


def link(href: str) -> Link:
    return Link(href=href)


# ---------------------------------------------------------------- Users
class UserPublic(BaseModel):
    """Vieso naudotojo informacija (be el. pasto ir slaptazodzio)."""

    model_config = OUTPUT_CONFIG

    id: int
    username: str


class UserProfile(BaseModel):
    """
    Naudotojo profilis (/api/auth/me, /api/users). Sukonstruotas is 2 esybiu:
    User + jo apzvalgu skaicius (Review). Rolė - is DB, ne is zetono.
    """

    model_config = OUTPUT_CONFIG

    id: int
    username: str
    email: str
    role: str
    created_at: datetime
    review_count: int = 0

    @computed_field(alias="_links")
    @property
    def links(self) -> dict[str, Link]:
        return {"self": link(f"{API}/users/{self.id}"), "collection": link(f"{API}/users")}


class RoleUpdate(InputModel):
    """Administratorius keicia naudotojo rolę."""

    role: Literal["user", "moderator", "admin"] = Field(examples=["moderator"])


# ---------------------------------------------------------------- Auth
class RegisterRequest(InputModel):
    """
    Registracija. Lauko "role" NERA - del extra="forbid" bandymas ji nurodyti -> 422.
    Taip neleidziama teisiu eskalacija (pvz. {"role": "admin"}).
    """

    username: str = Field(
        min_length=3, max_length=50, pattern=r"^[A-Za-z0-9_.-]+$", examples=["naujas_vartotojas"]
    )
    email: EmailStr = Field(max_length=255, examples=["naujas@example.com"])
    password: str = Field(min_length=8, max_length=72, examples=["Slaptazodis123!"])

    @field_validator("password")
    @classmethod
    def password_strength(cls, value: str) -> str:
        if not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("Password must contain at least one letter and one digit")
        # bcrypt naudoja tik pirmus 72 BAITUS (lietuviska raide = 2 baitai)
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password is too long (max 72 bytes)")
        return value


class LoginRequest(InputModel):
    username: str = Field(min_length=1, max_length=50, examples=["jonas"])
    password: str = Field(min_length=1, max_length=72, examples=["Slaptazodis123!"])


class TokenResponse(BaseModel):
    """
    Access zetonas grazinamas body (klientas ji deda i Authorization antraste).
    Refresh zetonas - TIK HttpOnly cookie (JavaScript jo nemato).
    """

    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Access žetono galiojimas sekundėmis", examples=[900])
    user: UserProfile


# ---------------------------------------------------------------- Series
class SeriesBase(BaseModel):
    title: str = Field(min_length=1, max_length=200, examples=["Breaking Bad"])
    description: str | None = Field(
        default=None,
        max_length=5000,
        examples=["Chemijos mokytojas tampa metamfetamino gamintoju."],
    )
    genre: str | None = Field(default=None, max_length=100, examples=["Drama"])
    release_year: int | None = Field(default=None, ge=1900, le=2100, examples=[2008])
    image_url: str | None = Field(
        default=None,
        max_length=500,
        # pilnas URL arba kelias nuo svetaines saknies (pvz. /posters/dark.webp)
        pattern=r"^(https?://|/)\S+$",
        examples=["https://example.com/breaking-bad.jpg"],
    )


class SeriesCreate(SeriesBase, InputModel):
    pass


class SeriesUpdate(SeriesBase, InputModel):
    """PUT - pilnas resurso pakeitimas, todel laukai tokie patys kaip kuriant."""


class SeriesRead(SeriesBase):
    model_config = OUTPUT_CONFIG

    id: int
    created_at: datetime

    @computed_field(alias="_links")
    @property
    def links(self) -> dict[str, Link]:
        return {
            "self": link(f"{API}/series/{self.id}"),
            "episodes": link(f"{API}/series/{self.id}/episodes"),
            "collection": link(f"{API}/series"),
        }


# ---------------------------------------------------------------- Episodes
class EpisodeBase(BaseModel):
    season_number: int = Field(ge=1, le=100, examples=[1])
    episode_number: int = Field(ge=1, le=500, examples=[1])
    title: str = Field(min_length=1, max_length=200, examples=["Pilot"])
    description: str | None = Field(default=None, max_length=5000)
    air_date: date | None = Field(default=None, examples=["2008-01-20"])
    duration_minutes: int | None = Field(default=None, ge=1, le=600, examples=[58])


class EpisodeCreate(EpisodeBase, InputModel):
    pass


class EpisodeUpdate(EpisodeBase, InputModel):
    pass


class EpisodeRead(EpisodeBase):
    model_config = OUTPUT_CONFIG

    id: int
    series_id: int

    @computed_field(alias="_links")
    @property
    def links(self) -> dict[str, Link]:
        base = f"{API}/series/{self.series_id}"
        return {
            "self": link(f"{base}/episodes/{self.id}"),
            "series": link(base),
            "reviews": link(f"{base}/episodes/{self.id}/reviews"),
            "collection": link(f"{base}/episodes"),
        }


# ---------------------------------------------------------------- Reviews
class ReviewBase(BaseModel):
    rating: int = Field(ge=1, le=10, description="Įvertinimas nuo 1 iki 10", examples=[9])
    content: str = Field(
        min_length=10,
        max_length=5000,
        examples=["Puikus pilotinis epizodas, nuo pirmos minutės įsitraukiau."],
    )


class ReviewCreate(ReviewBase, InputModel):
    """
    Autorius NENURODOMAS - jis imamas is JWT zetono (sub). Bandymas atsiusti
    "user_id" -> 422 (extra="forbid"), todel parasyti kito vardu neimanoma.
    """


class ReviewUpdate(ReviewBase, InputModel):
    """Atnaujinti galima tik ivertinima ir teksta (ne autoriu ar epizoda)."""


class ReviewRead(ReviewBase):
    model_config = OUTPUT_CONFIG

    id: int
    episode_id: int
    series_id: int
    series_title: str
    episode_title: str
    episode_code: str = Field(examples=["S01E01"])
    user: UserPublic
    created_at: datetime
    updated_at: datetime

    @computed_field(alias="_links")
    @property
    def links(self) -> dict[str, Link]:
        episode = f"{API}/series/{self.series_id}/episodes/{self.episode_id}"
        return {
            "self": link(f"{episode}/reviews/{self.id}"),
            "episode": link(episode),
            "series": link(f"{API}/series/{self.series_id}"),
            "collection": link(f"{episode}/reviews"),
        }


# ---------------------------------------------------------------- Puslapiavimas
T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """Puslapiuotas sarasas su navigacijos nuorodomis (first/prev/next/last)."""

    items: list[T]
    page: int = Field(examples=[1])
    page_size: int = Field(examples=[10])
    total_items: int = Field(examples=[23])
    total_pages: int = Field(examples=[3])
    links: dict[str, Link] = Field(serialization_alias="_links")


# ---------------------------------------------------------------- Dashboard
class DashboardTotals(BaseModel):
    series: int
    episodes: int
    reviews: int
    users: int


class TopSeries(BaseModel):
    id: int
    title: str
    genre: str | None
    average_rating: float = Field(examples=[9.3])
    review_count: int
    links: dict[str, Link] = Field(serialization_alias="_links")


class LatestReview(BaseModel):
    id: int
    rating: int
    content: str
    created_at: datetime
    author: str
    series_title: str
    episode_code: str = Field(examples=["S01E01"])
    episode_title: str
    links: dict[str, Link] = Field(serialization_alias="_links")


class Dashboard(BaseModel):
    """Suvestine, sukonstruota is 4 esybiu: Series, Episode, Review, User."""

    totals: DashboardTotals
    top_rated_series: list[TopSeries]
    latest_reviews: list[LatestReview]
    links: dict[str, Link] = Field(serialization_alias="_links")


# ---------------------------------------------------------------- Errors
class ErrorMessage(BaseModel):
    """Klaidos atsakymo formatas (404 ir pan.) - naudojamas OpenAPI dokumentacijoje."""

    detail: str = Field(examples=["Series not found"])
