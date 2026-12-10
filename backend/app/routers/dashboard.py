"""
Panele (dashboard) - resursas, sukonstruotas is keliu esybiu:
  Series + Episode + Review (+ User).

Naudojama pagrindiniame UI puslapyje (lab3): bendra statistika,
geriausiai ivertinti serialai ir naujausios apzvalgos.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Episode, Review, Series, User
from app.schemas import Dashboard

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

API = "/api"


@router.get(
    "",
    response_model=Dashboard,
    summary="Suvestinė: statistika, geriausi serialai ir naujausios apžvalgos",
)
def get_dashboard(
    limit: Annotated[int, Query(ge=1, le=20, description="Kiek įrašų rodyti sąrašuose")] = 5,
    db: Session = Depends(get_db),
):
    totals = {
        "series": db.scalar(select(func.count(Series.id))),
        "episodes": db.scalar(select(func.count(Episode.id))),
        "reviews": db.scalar(select(func.count(Review.id))),
        "users": db.scalar(select(func.count(User.id))),
    }

    # Serialo vidurkis skaiciuojamas is visu jo epizodu apzvalgu (Series -> Episode -> Review)
    avg_rating = func.round(func.avg(Review.rating), 1)
    top_rows = db.execute(
        select(
            Series.id,
            Series.title,
            Series.genre,
            avg_rating.label("average_rating"),
            func.count(Review.id).label("review_count"),
        )
        .join(Episode, Episode.series_id == Series.id)
        .join(Review, Review.episode_id == Episode.id)
        .group_by(Series.id)
        .order_by(avg_rating.desc(), func.count(Review.id).desc(), Series.title)
        .limit(limit)
    ).all()
    top_rated_series = [
        {
            "id": r.id,
            "title": r.title,
            "genre": r.genre,
            "average_rating": float(r.average_rating),
            "review_count": r.review_count,
            "links": {"self": {"href": f"{API}/series/{r.id}"}},
        }
        for r in top_rows
    ]

    latest_rows = db.execute(
        select(Review, Episode, Series, User)
        .join(Episode, Review.episode_id == Episode.id)
        .join(Series, Episode.series_id == Series.id)
        .join(User, Review.user_id == User.id)
        .order_by(Review.created_at.desc(), Review.id.desc())
        .limit(limit)
    ).all()
    latest_reviews = [
        {
            "id": review.id,
            "rating": review.rating,
            "content": review.content,
            "created_at": review.created_at,
            "author": user.username,
            "series_title": series.title,
            "episode_code": f"S{episode.season_number:02d}E{episode.episode_number:02d}",
            "episode_title": episode.title,
            "links": {
                "self": {
                    "href": f"{API}/series/{series.id}/episodes/{episode.id}/reviews/{review.id}"
                },
                "episode": {"href": f"{API}/series/{series.id}/episodes/{episode.id}"},
                "series": {"href": f"{API}/series/{series.id}"},
            },
        }
        for review, episode, series, user in latest_rows
    ]

    return {
        "totals": totals,
        "top_rated_series": top_rated_series,
        "latest_reviews": latest_reviews,
        "links": {
            "self": {"href": f"{API}/dashboard"},
            "series": {"href": f"{API}/series"},
        },
    }
