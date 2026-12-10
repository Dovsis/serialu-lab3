from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import AUTH_RESPONSES, CurrentUser, get_current_user
from app.database import get_db
from app.lookups import BAD_REQUEST, get_episode_or_404, get_review_or_404
from app.models import Episode, Review, UserRole
from app.pagination import PageParam, PageSizeParam, paginate
from app.schemas import MAX_ID, ErrorMessage, Page, ReviewCreate, ReviewRead, ReviewUpdate

router = APIRouter(
    prefix="/series/{series_id}/episodes/{episode_id}/reviews", tags=["Reviews"]
)

NOT_FOUND = {
    404: {"model": ErrorMessage, "description": "Serialas, epizodas arba apžvalga nerasta"}
}

# Rolės, kurios gali trinti BET KURIA apzvalga (moderavimas)
MODERATION_ROLES = {UserRole.moderator.value, UserRole.admin.value}


def _forbidden(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, detail=detail)


@router.get(
    "",
    response_model=Page[ReviewRead],
    responses=NOT_FOUND,
    summary="Gauti epizodo apžvalgų sąrašą (su puslapiavimu ir filtrais)",
)
def list_reviews(
    series_id: int,
    episode_id: int,
    request: Request,
    page: PageParam = 1,
    page_size: PageSizeParam = 10,
    min_rating: Annotated[int | None, Query(ge=1, le=10, description="Įvertinimas ne mažesnis nei")] = None,
    max_rating: Annotated[int | None, Query(ge=1, le=10, description="Įvertinimas ne didesnis nei")] = None,
    user_id: Annotated[int | None, Query(ge=1, le=MAX_ID, description="Tik šio naudotojo apžvalgos")] = None,
    db: Session = Depends(get_db),
):
    get_episode_or_404(db, series_id, episode_id)
    stmt = (
        select(Review)
        .where(Review.episode_id == episode_id)
        # autorius ir epizodas uzkraunami viena papildoma uzklausa (ne po viena kiekvienai apzvalgai)
        .options(selectinload(Review.user), selectinload(Review.episode).selectinload(Episode.series))
    )
    if min_rating is not None:
        stmt = stmt.where(Review.rating >= min_rating)
    if max_rating is not None:
        stmt = stmt.where(Review.rating <= max_rating)
    if user_id is not None:
        stmt = stmt.where(Review.user_id == user_id)
    stmt = stmt.order_by(Review.created_at.desc(), Review.id.desc())
    return paginate(db, stmt, request, page, page_size)


@router.get(
    "/{review_id}",
    response_model=ReviewRead,
    responses=NOT_FOUND,
    summary="Gauti vieną apžvalgą",
)
def get_review(
    series_id: int, episode_id: int, review_id: int, db: Session = Depends(get_db)
):
    return get_review_or_404(db, series_id, episode_id, review_id)


@router.post(
    "",
    response_model=ReviewRead,
    status_code=status.HTTP_201_CREATED,
    responses={**NOT_FOUND, **BAD_REQUEST, **AUTH_RESPONSES},
    summary="Parašyti epizodo apžvalgą (bet kuris prisijungęs naudotojas)",
)
def create_review(
    series_id: int,
    episode_id: int,
    data: ReviewCreate,
    response: Response,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    get_episode_or_404(db, series_id, episode_id)
    # Autorius - IS ZETONO, ne is uzklausos body
    review = Review(episode_id=episode_id, user_id=current.id, **data.model_dump())
    db.add(review)
    db.commit()
    db.refresh(review)
    response.headers["Location"] = (
        f"/api/series/{series_id}/episodes/{episode_id}/reviews/{review.id}"
    )
    return review


@router.put(
    "/{review_id}",
    response_model=ReviewRead,
    responses={**NOT_FOUND, **BAD_REQUEST, **AUTH_RESPONSES},
    summary="Redaguoti apžvalgą (tik jos autorius)",
)
def update_review(
    series_id: int,
    episode_id: int,
    review_id: int,
    data: ReviewUpdate,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = get_review_or_404(db, series_id, episode_id, review_id)
    # Nuosavybes patikra: rolė cia nepadeda - net admin negali keisti SVETIMO teksto
    if review.user_id != current.id:
        raise _forbidden("You can only edit your own reviews")
    for field, value in data.model_dump().items():
        setattr(review, field, value)
    db.commit()
    db.refresh(review)
    return review


@router.delete(
    "/{review_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={**NOT_FOUND, **AUTH_RESPONSES},
    summary="Ištrinti apžvalgą (autorius, moderatorius arba admin)",
)
def delete_review(
    series_id: int,
    episode_id: int,
    review_id: int,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = get_review_or_404(db, series_id, episode_id, review_id)
    # Savo - visada galima; svetima - tik moderatorius arba admin
    if review.user_id != current.id and current.role not in MODERATION_ROLES:
        raise _forbidden("You can only delete your own reviews")
    db.delete(review)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
