from datetime import date, datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, EmailStr, Field, computed_field, field_validator

API = "/api"

# PostgreSQL INTEGER max
MAX_ID = 2_147_483_647


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    @field_validator("*", mode="after")
    @classmethod
    def no_nul_characters(cls, value):
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("NUL character is not allowed")
        return value


OUTPUT_CONFIG = ConfigDict(from_attributes=True)


class Link(BaseModel):
    href: str


def link(href: str) -> Link:
    return Link(href=href)


class UserPublic(BaseModel):
    model_config = OUTPUT_CONFIG

    id: int
    username: str


class UserProfile(BaseModel):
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
    role: Literal["user", "moderator", "admin"] = Field(examples=["moderator"])


class RegisterRequest(InputModel):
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
        # bcrypt max 72 baitai
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password is too long (max 72 bytes)")
        return value


class LoginRequest(InputModel):
    username: str = Field(min_length=1, max_length=50, examples=["jonas"])
    password: str = Field(min_length=1, max_length=72, examples=["Slaptazodis123!"])


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = Field(description="Access žetono galiojimas sekundėmis", examples=[900])
    user: UserProfile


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
        # URL arba kelias, pvz. /posters/dark.webp
        pattern=r"^(https?://|/)\S+$",
        examples=["https://example.com/breaking-bad.jpg"],
    )


class SeriesCreate(SeriesBase, InputModel):
    pass


class SeriesUpdate(SeriesBase, InputModel):
    pass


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


class ReviewBase(BaseModel):
    rating: int = Field(ge=1, le=10, description="Įvertinimas nuo 1 iki 10", examples=[9])
    content: str = Field(
        min_length=10,
        max_length=5000,
        examples=["Puikus pilotinis epizodas, nuo pirmos minutės įsitraukiau."],
    )


class ReviewCreate(ReviewBase, InputModel):
    pass


class ReviewUpdate(ReviewBase, InputModel):
    pass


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


T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    page: int = Field(examples=[1])
    page_size: int = Field(examples=[10])
    total_items: int = Field(examples=[23])
    total_pages: int = Field(examples=[3])
    links: dict[str, Link] = Field(serialization_alias="_links")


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
    totals: DashboardTotals
    top_rated_series: list[TopSeries]
    latest_reviews: list[LatestReview]
    links: dict[str, Link] = Field(serialization_alias="_links")


class ErrorMessage(BaseModel):
    detail: str = Field(examples=["Series not found"])
