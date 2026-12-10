"""
Naudotoju valdymas - TIK administratoriui (router lygio priklausomybe).

Apsauga nuo "issikasimo i kampa": administratorius negali istrinti savo
paskyros ar pakeisti savo rolės (kitaip sistema galetu likti be admin).
"""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import AUTH_RESPONSES, CurrentUser, admin_only
from app.database import get_db
from app.lookups import BAD_REQUEST
from app.models import User, UserRole
from app.pagination import PageParam, PageSizeParam, paginate
from app.schemas import MAX_ID, ErrorMessage, Page, RoleUpdate, UserProfile

router = APIRouter(
    prefix="/users",
    tags=["Users (admin)"],
    dependencies=[Depends(admin_only)],  # VISI sio routerio endpoint'ai - tik admin
    responses=AUTH_RESPONSES,
)

NOT_FOUND = {404: {"model": ErrorMessage, "description": "Naudotojas nerastas"}}


def _get_user_or_404(db: Session, user_id: int) -> User:
    user = db.get(User, user_id) if 1 <= user_id <= MAX_ID else None
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="User not found")
    return user


def _not_self(current: CurrentUser, user: User, action: str) -> None:
    if current.id == user.id:
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail=f"Administrators cannot {action} their own account")


@router.get("", response_model=Page[UserProfile], summary="Naudotojų sąrašas (su puslapiavimu ir filtrais)")
def list_users(
    request: Request,
    page: PageParam = 1,
    page_size: PageSizeParam = 10,
    role: Annotated[Literal["user", "moderator", "admin"] | None, Query(description="Tik nurodytos rolės")] = None,
    username: Annotated[str | None, Query(max_length=50, description="Varde yra")] = None,
    db: Session = Depends(get_db),
):
    stmt = select(User)
    if role:
        stmt = stmt.where(User.role == UserRole(role))
    if username:
        stmt = stmt.where(User.username.icontains(username, autoescape=True))
    return paginate(db, stmt.order_by(User.id), request, page, page_size)


@router.get("/{user_id}", response_model=UserProfile, responses=NOT_FOUND, summary="Vieno naudotojo informacija")
def get_user(user_id: int, db: Session = Depends(get_db)):
    return _get_user_or_404(db, user_id)


@router.put(
    "/{user_id}/role",
    response_model=UserProfile,
    responses={**NOT_FOUND, **BAD_REQUEST},
    summary="Pakeisti naudotojo rolę (įsigalioja po refresh / naujo prisijungimo)",
)
def update_role(
    user_id: int,
    data: RoleUpdate,
    current: CurrentUser = Depends(admin_only),
    db: Session = Depends(get_db),
):
    user = _get_user_or_404(db, user_id)
    _not_self(current, user, "change the role of")
    user.role = UserRole(data.role)
    db.commit()
    db.refresh(user)
    return user


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=NOT_FOUND,
    summary="Ištrinti naudotoją (kartu su jo apžvalgomis ir žetonais)",
)
def delete_user(
    user_id: int,
    current: CurrentUser = Depends(admin_only),
    db: Session = Depends(get_db),
):
    user = _get_user_or_404(db, user_id)
    _not_self(current, user, "delete")
    db.delete(user)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
