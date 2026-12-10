from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.config import settings

# Engine - prisijungimu prie PostgreSQL "fabrikas"
engine = create_engine(settings.database_url, echo=False)

# Kiekvienai HTTP uzklausai kursime atskira sesija
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    """Bazine klase visiems ORM modeliams."""


def get_db():
    """FastAPI dependency: atidaro sesija uzklausai ir ja uzdaro po atsakymo."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
