from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Episode, Review, Series
from app.schemas import MAX_ID, ErrorMessage

BAD_REQUEST = {400: {"model": ErrorMessage, "description": "Netaisyklingas JSON"}}


def _not_found(what: str) -> HTTPException:
    return HTTPException(status.HTTP_404_NOT_FOUND, detail=f"{what} not found")


def _valid_id(value: int) -> bool:
    return 1 <= value <= MAX_ID


def get_series_or_404(db: Session, series_id: int) -> Series:
    series = db.get(Series, series_id) if _valid_id(series_id) else None
    if series is None:
        raise _not_found("Series")
    return series


def get_episode_or_404(db: Session, series_id: int, episode_id: int) -> Episode:
    get_series_or_404(db, series_id)
    episode = None
    if _valid_id(episode_id):
        episode = db.scalar(
            select(Episode).where(Episode.id == episode_id, Episode.series_id == series_id)
        )
    if episode is None:
        raise _not_found("Episode")
    return episode


def get_review_or_404(
    db: Session, series_id: int, episode_id: int, review_id: int
) -> Review:
    get_episode_or_404(db, series_id, episode_id)
    review = None
    if _valid_id(review_id):
        review = db.scalar(
            select(Review).where(Review.id == review_id, Review.episode_id == episode_id)
        )
    if review is None:
        raise _not_found("Review")
    return review
