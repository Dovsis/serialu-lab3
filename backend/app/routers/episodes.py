from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import AUTH_RESPONSES, admin_only
from app.database import get_db
from app.lookups import BAD_REQUEST, get_episode_or_404, get_series_or_404
from app.models import Episode
from app.pagination import PageParam, PageSizeParam, paginate
from app.schemas import EpisodeCreate, EpisodeRead, EpisodeUpdate, ErrorMessage, Page

router = APIRouter(prefix="/series/{series_id}/episodes", tags=["Episodes"])

NOT_FOUND = {404: {"model": ErrorMessage, "description": "Serialas arba epizodas nerastas"}}
CONFLICT = {409: {"model": ErrorMessage, "description": "Toks sezono ir epizodo numeris jau egzistuoja"}}


def _commit_or_409(db: Session, data: EpisodeCreate | EpisodeUpdate) -> None:
    """Jei pazeidziamas UNIQUE(series_id, season, episode) - grazinam 409 Conflict."""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            detail=f"Episode S{data.season_number:02d}E{data.episode_number:02d} "
            "already exists in this series",
        )


@router.get(
    "",
    response_model=Page[EpisodeRead],
    responses=NOT_FOUND,
    summary="Gauti serialo epizodų sąrašą (su puslapiavimu ir filtrais)",
)
def list_episodes(
    series_id: int,
    request: Request,
    page: PageParam = 1,
    page_size: PageSizeParam = 10,
    season: Annotated[int | None, Query(ge=1, le=100, description="Tik nurodytas sezonas")] = None,
    title: Annotated[str | None, Query(max_length=200, description="Pavadinime yra")] = None,
    db: Session = Depends(get_db),
):
    get_series_or_404(db, series_id)
    stmt = select(Episode).where(Episode.series_id == series_id)
    if season is not None:
        stmt = stmt.where(Episode.season_number == season)
    if title:
        stmt = stmt.where(Episode.title.icontains(title, autoescape=True))
    stmt = stmt.order_by(Episode.season_number, Episode.episode_number)
    return paginate(db, stmt, request, page, page_size)


@router.get(
    "/{episode_id}",
    response_model=EpisodeRead,
    responses=NOT_FOUND,
    summary="Gauti vieno epizodo informaciją",
)
def get_episode(series_id: int, episode_id: int, db: Session = Depends(get_db)):
    return get_episode_or_404(db, series_id, episode_id)


@router.post(
    "",
    response_model=EpisodeRead,
    status_code=status.HTTP_201_CREATED,
    responses={**NOT_FOUND, **CONFLICT, **BAD_REQUEST, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Pridėti naują epizodą serialui (tik admin)",
)
def create_episode(
    series_id: int, data: EpisodeCreate, response: Response, db: Session = Depends(get_db)
):
    get_series_or_404(db, series_id)
    episode = Episode(series_id=series_id, **data.model_dump())
    db.add(episode)
    _commit_or_409(db, data)
    db.refresh(episode)
    response.headers["Location"] = f"/api/series/{series_id}/episodes/{episode.id}"
    return episode


@router.put(
    "/{episode_id}",
    response_model=EpisodeRead,
    responses={**NOT_FOUND, **CONFLICT, **BAD_REQUEST, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Atnaujinti epizodo informaciją (tik admin)",
)
def update_episode(
    series_id: int, episode_id: int, data: EpisodeUpdate, db: Session = Depends(get_db)
):
    episode = get_episode_or_404(db, series_id, episode_id)
    for field, value in data.model_dump().items():
        setattr(episode, field, value)
    _commit_or_409(db, data)
    db.refresh(episode)
    return episode


@router.delete(
    "/{episode_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**NOT_FOUND, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Ištrinti epizodą su apžvalgomis (tik admin)",
)
def delete_episode(series_id: int, episode_id: int, db: Session = Depends(get_db)):
    episode = get_episode_or_404(db, series_id, episode_id)
    db.delete(episode)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
