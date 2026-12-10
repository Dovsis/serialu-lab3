from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import AUTH_RESPONSES, admin_only
from app.database import get_db
from app.lookups import BAD_REQUEST, get_series_or_404
from app.models import Series
from app.pagination import PageParam, PageSizeParam, paginate
from app.schemas import ErrorMessage, Page, SeriesCreate, SeriesRead, SeriesUpdate

router = APIRouter(prefix="/series", tags=["Series"])

NOT_FOUND = {404: {"model": ErrorMessage, "description": "Serialas nerastas"}}


@router.get(
    "",
    response_model=Page[SeriesRead],
    summary="Gauti serialų sąrašą (su puslapiavimu ir filtrais)",
)
def list_series(
    request: Request,
    page: PageParam = 1,
    page_size: PageSizeParam = 10,
    title: Annotated[str | None, Query(max_length=200, description="Pavadinime yra (nepriklauso nuo raidžių dydžio)")] = None,
    genre: Annotated[str | None, Query(max_length=100, description="Žanre yra, pvz. drama")] = None,
    year_from: Annotated[int | None, Query(ge=1900, le=2100, description="Išleista nuo metų")] = None,
    year_to: Annotated[int | None, Query(ge=1900, le=2100, description="Išleista iki metų")] = None,
    db: Session = Depends(get_db),
):
    stmt = select(Series)
    if title:
        stmt = stmt.where(Series.title.icontains(title, autoescape=True))
    if genre:
        stmt = stmt.where(Series.genre.icontains(genre, autoescape=True))
    if year_from is not None:
        stmt = stmt.where(Series.release_year >= year_from)
    if year_to is not None:
        stmt = stmt.where(Series.release_year <= year_to)
    stmt = stmt.order_by(Series.title, Series.id)
    return paginate(db, stmt, request, page, page_size)


@router.get(
    "/{series_id}",
    response_model=SeriesRead,
    responses=NOT_FOUND,
    summary="Gauti vieno serialo informaciją",
)
def get_series(series_id: int, db: Session = Depends(get_db)):
    return get_series_or_404(db, series_id)


@router.post(
    "",
    response_model=SeriesRead,
    status_code=status.HTTP_201_CREATED,
    responses={**BAD_REQUEST, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Sukurti naują serialą (tik admin)",
)
def create_series(data: SeriesCreate, response: Response, db: Session = Depends(get_db)):
    series = Series(**data.model_dump())
    db.add(series)
    db.commit()
    db.refresh(series)  # paimam DB sugeneruotus laukus (id, created_at)
    response.headers["Location"] = f"/api/series/{series.id}"
    return series


@router.put(
    "/{series_id}",
    response_model=SeriesRead,
    responses={**NOT_FOUND, **BAD_REQUEST, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Atnaujinti serialo informaciją (tik admin)",
)
def update_series(series_id: int, data: SeriesUpdate, db: Session = Depends(get_db)):
    series = get_series_or_404(db, series_id)
    for field, value in data.model_dump().items():
        setattr(series, field, value)
    db.commit()
    db.refresh(series)
    return series


@router.delete(
    "/{series_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**NOT_FOUND, **AUTH_RESPONSES},
    dependencies=[Depends(admin_only)],
    summary="Ištrinti serialą su epizodais ir apžvalgomis (tik admin)",
)
def delete_series(series_id: int, db: Session = Depends(get_db)):
    series = get_series_or_404(db, series_id)
    db.delete(series)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
