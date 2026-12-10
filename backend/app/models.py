import enum
from datetime import date, datetime

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
    select,
)
from sqlalchemy.orm import Mapped, column_property, mapped_column, relationship

from app.database import Base


class UserRole(str, enum.Enum):
    """
    user      - raso, redaguoja ir trina SAVO apzvalgas
    moderator - kaip user + gali trinti BET KURIA apzvalga (turinio prieziura)
    admin     - viskas: serialai, epizodai, naudotojai, apzvalgos
    """

    user = "user"
    moderator = "moderator"
    admin = "admin"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(
        Enum(UserRole, name="user_role"), default=UserRole.user
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Istrynus naudotoja, istrinamos ir jo apzvalgos bei zetonai
    reviews: Mapped[list["Review"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    refresh_tokens: Mapped[list["RefreshToken"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


class Series(Base):
    __tablename__ = "series"

    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(200), index=True)
    description: Mapped[str | None] = mapped_column(Text)
    genre: Mapped[str | None] = mapped_column(String(100))
    release_year: Mapped[int | None] = mapped_column(Integer)
    image_url: Mapped[str | None] = mapped_column(String(500))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

    # Istrynus seriala, istrinami jo epizodai (o per juos - ir apzvalgos)
    episodes: Mapped[list["Episode"]] = relationship(
        back_populates="series",
        cascade="all, delete-orphan",
        order_by="(Episode.season_number, Episode.episode_number)",
    )


class Episode(Base):
    __tablename__ = "episodes"
    __table_args__ = (
        # Tame paciame seriale negali buti dvieju S01E01
        UniqueConstraint(
            "series_id", "season_number", "episode_number", name="uq_episode_number"
        ),
        CheckConstraint("season_number > 0", name="ck_season_positive"),
        CheckConstraint("episode_number > 0", name="ck_episode_positive"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    series_id: Mapped[int] = mapped_column(
        ForeignKey("series.id", ondelete="CASCADE"), index=True
    )
    season_number: Mapped[int] = mapped_column(Integer)
    episode_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str | None] = mapped_column(Text)
    air_date: Mapped[date | None] = mapped_column(Date)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)

    series: Mapped["Series"] = relationship(back_populates="episodes")
    reviews: Mapped[list["Review"]] = relationship(
        back_populates="episode", cascade="all, delete-orphan"
    )


class Review(Base):
    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint("rating BETWEEN 1 AND 10", name="ck_rating_range"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    episode_id: Mapped[int] = mapped_column(
        ForeignKey("episodes.id", ondelete="CASCADE"), index=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    rating: Mapped[int] = mapped_column(Integer)
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    episode: Mapped["Episode"] = relationship(back_populates="reviews")
    user: Mapped["User"] = relationship(back_populates="reviews")

    @property
    def series_id(self) -> int:
        """Serialo ID per epizoda - reikalingas hypermedia nuorodoms."""
        return self.episode.series_id

    # Lab3: UI rodo apzvalgas be papildomu uzklausu (pvz. "Mano apzvalgos" puslapyje)
    @property
    def series_title(self) -> str:
        return self.episode.series.title

    @property
    def episode_title(self) -> str:
        return self.episode.title

    @property
    def episode_code(self) -> str:
        return f"S{self.episode.season_number:02d}E{self.episode.episode_number:02d}"


# Naudotojo apzvalgu skaicius - skaiciuojamas DB uzklausoje (koreliuota subuzklausa),
# todel profilyje ir naudotoju sarase nereikia atskiru uzklausu kiekvienam naudotojui.
User.review_count = column_property(
    select(func.count(Review.id)).where(Review.user_id == User.id).correlate_except(Review).scalar_subquery(),
    deferred=False,
)


class RefreshToken(Base):
    """
    Isduoti refresh zetonai. Saugomas tik zetono ID (jti), ne pats zetonas.

    Rotacija: kiekvienas /refresh pazymi sena zetona panaudotu (revoked_at)
    ir isduoda nauja (replaced_by). Jei kas nors bando panaudoti jau atsaukta
    zetona - tai vagystes pozymis, atsaukiami VISI naudotojo zetonai.
    """

    __tablename__ = "refresh_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    jti: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    replaced_by: Mapped[str | None] = mapped_column(String(64))

    user: Mapped["User"] = relationship(back_populates="refresh_tokens")


class RevokedAccessToken(Base):
    """
    Access zetonu "juodasis sarasas". Po logout access zetonas butu galiojes
    dar iki 15 min - todel jo jti irasomas cia ir tikrinamas kiekvienoje uzklausoje.
    expires_at leidzia isvalyti senus irasus (pasibaigusiu zetonu tikrinti nebereikia).
    """

    __tablename__ = "revoked_access_tokens"

    jti: Mapped[str] = mapped_column(String(64), primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
