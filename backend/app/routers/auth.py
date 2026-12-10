"""
Autentifikacija: register, login, refresh, logout, me.

Zetonu strategija:
  access  - 15 min, body -> klientas siuncia "Authorization: Bearer ..."
  refresh - 7 d., TIK HttpOnly + Secure + SameSite=Strict cookie, path=/api/auth
            (JavaScript jo nemato -> XSS negali pavogti; siunciamas tik i /api/auth/*)

Refresh rotacija: kiekvienas /refresh seną zetoną pazymi panaudotu ir isduoda nauja.
Panaudoto zetono pakartotinis naudojimas = vagystes pozymis -> atsaukiami VISI
naudotojo refresh zetonai (prisijungti teks is naujo).
"""
from datetime import datetime, timezone

from fastapi import APIRouter, Cookie, Depends, HTTPException, Request, Response, status
from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, selectinload

from app.auth import CurrentUser, get_current_user, unauthorized
from app.config import settings
from app.database import get_db
from app.lookups import BAD_REQUEST
from app.models import Episode, RefreshToken, Review, RevokedAccessToken, User, UserRole
from app.pagination import PageParam, PageSizeParam, paginate
from app.schemas import (
    ErrorMessage,
    LoginRequest,
    Page,
    ReviewRead,
    RegisterRequest,
    TokenResponse,
    UserProfile,
)
from app.security import (
    DUMMY_HASH,
    REFRESH,
    TokenError,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Auth"])

COOKIE_NAME = "refresh_token"
COOKIE_PATH = "/api/auth"

UNAUTHORIZED = {401: {"model": ErrorMessage, "description": "Neprisijungta arba žetonas negalioja"}}


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _profile(db: Session, user: User) -> UserProfile:
    """Profilis is 2 esybiu: User + jo apzvalgu skaicius (User.review_count, zr. models.py)."""
    db.refresh(user)  # perskaitom review_count is DB
    return UserProfile.model_validate(user)


def _set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        max_age=settings.refresh_token_expire_days * 24 * 3600,
        path=COOKIE_PATH,       # narsykle siuncia cookie TIK i /api/auth/*
        httponly=True,          # JavaScript (document.cookie) jo nemato -> apsauga nuo XSS
        secure=settings.cookie_secure,  # tik per HTTPS (localhost - isimtis)
        samesite="strict",      # nesiunciamas is svetimu svetainiu -> apsauga nuo CSRF
    )


def _clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        key=COOKIE_NAME, path=COOKIE_PATH, httponly=True,
        secure=settings.cookie_secure, samesite="strict",
    )


def _issue_tokens(db: Session, user: User, response: Response) -> tuple[TokenResponse, str]:
    """
    Sukuria access + refresh pora, refresh irasa prideda i DB sesija (commit - kvieciancioji
    funkcija) ir nustato cookie. Grazina atsakyma ir naujo refresh zetono jti.
    """
    role = user.role.value
    access, _, _ = create_access_token(user.id, role)
    refresh, refresh_jti, refresh_exp = create_refresh_token(user.id, role)
    db.add(RefreshToken(jti=refresh_jti, user_id=user.id, expires_at=refresh_exp))
    _set_refresh_cookie(response, refresh)
    body = TokenResponse(
        access_token=access,
        expires_in=settings.access_token_expire_minutes * 60,
        user=_profile(db, user),
    )
    return body, refresh_jti


def _revoke_all_refresh_tokens(db: Session, user_id: int) -> None:
    db.execute(
        update(RefreshToken)
        .where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))
        .values(revoked_at=_now())
    )


# ------------------------------------------------------------------ register
@router.post(
    "/register",
    response_model=UserProfile,
    status_code=status.HTTP_201_CREATED,
    responses={
        **BAD_REQUEST,
        409: {"model": ErrorMessage, "description": "Vardas arba el. paštas jau užimtas"},
    },
    summary="Registruotis (naujam naudotojui visada suteikiama rolė user)",
)
def register(data: RegisterRequest, response: Response, db: Session = Depends(get_db)):
    email = data.email.lower()
    taken = db.scalar(
        select(User).where(
            (func.lower(User.username) == data.username.lower()) | (User.email == email)
        )
    )
    if taken is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="Username or email already taken")

    user = User(
        username=data.username,
        email=email,
        password_hash=hash_password(data.password),
        role=UserRole.user,  # rolė NIEKADA neimama is uzklausos
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    response.headers["Location"] = f"/api/users/{user.id}"
    return _profile(db, user)


# ------------------------------------------------------------------ login
@router.post(
    "/login",
    response_model=TokenResponse,
    responses={**BAD_REQUEST, **UNAUTHORIZED},
    summary="Prisijungti: access žetonas body, refresh žetonas HttpOnly cookie",
)
def login(data: LoginRequest, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(func.lower(User.username) == data.username.lower()))
    # Visada tikrinam slaptazodi (net jei naudotojo nera), kad pagal atsakymo laika
    # nebutu galima nustatyti, kurie vardai egzistuoja. Klaidos tekstas - vienodas.
    password_ok = verify_password(data.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not password_ok:
        raise unauthorized("Invalid username or password")
    body, _ = _issue_tokens(db, user, response)
    db.commit()
    return body


# ------------------------------------------------------------------ refresh
@router.post(
    "/refresh",
    response_model=TokenResponse,
    responses=UNAUTHORIZED,
    summary="Gauti naują žetonų porą pagal refresh cookie (rotacija)",
)
def refresh(
    response: Response,
    refresh_token: str | None = Cookie(default=None, include_in_schema=False),
    db: Session = Depends(get_db),
):
    if not refresh_token:
        raise unauthorized("Refresh token missing")
    try:
        payload = decode_token(refresh_token, REFRESH)
    except TokenError as exc:
        _clear_refresh_cookie(response)
        raise unauthorized(str(exc))

    record = db.scalar(select(RefreshToken).where(RefreshToken.jti == payload["jti"]))
    if record is None:
        raise unauthorized("Refresh token not recognized")

    if record.revoked_at is not None:
        # Jau panaudotas arba atsauktas zetonas naudojamas dar karta -> greiciausiai pavogtas.
        _revoke_all_refresh_tokens(db, record.user_id)
        db.commit()
        raise unauthorized("Refresh token reuse detected - all sessions revoked")

    user = db.get(User, record.user_id)
    if user is None:
        raise unauthorized("User no longer exists")

    # Rotacija (viena transakcija): senas -> panaudotas, isduodama nauja pora.
    # Rolė imama is DB, todel pasikeitusi rolė isigalioja po refresh.
    body, new_jti = _issue_tokens(db, user, response)
    record.revoked_at = _now()
    record.replaced_by = new_jti
    db.commit()
    return body


# ------------------------------------------------------------------ logout
@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=UNAUTHORIZED,
    summary="Atsijungti: atšaukia access ir refresh žetonus",
)
def logout(
    current: CurrentUser = Depends(get_current_user),
    refresh_token: str | None = Cookie(default=None, include_in_schema=False),
    db: Session = Depends(get_db),
):
    # 1. Access zetonas -> juodasis sarasas (nebegalioja iskart, o ne po 15 min)
    db.add(RevokedAccessToken(jti=current.jti, expires_at=current.expires_at))

    # 2. Refresh zetonas (jei atsiustas ir priklauso tam paciam naudotojui) -> atsauktas
    if refresh_token:
        try:
            payload = decode_token(refresh_token, REFRESH)
            if int(payload["sub"]) == current.id:
                db.execute(
                    update(RefreshToken)
                    .where(RefreshToken.jti == payload["jti"], RefreshToken.revoked_at.is_(None))
                    .values(revoked_at=_now())
                )
        except TokenError:
            pass  # blogas refresh zetonas - vis tiek atjungiam

    # 3. Isvalom pasibaigusius juodojo saraso irasus (ju tikrinti nebereikia)
    db.execute(delete(RevokedAccessToken).where(RevokedAccessToken.expires_at < _now()))
    db.commit()

    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_refresh_cookie(response)
    return response


# ------------------------------------------------------------------ me
@router.get(
    "/me",
    response_model=UserProfile,
    responses=UNAUTHORIZED,
    summary="Prisijungusio naudotojo profilis",
)
def me(current: CurrentUser = Depends(get_current_user), db: Session = Depends(get_db)):
    return _profile(db, current.user)


@router.get(
    "/me/reviews",
    response_model=Page[ReviewRead],
    responses=UNAUTHORIZED,
    summary="Mano parašytos apžvalgos (visuose serialuose)",
)
def my_reviews(
    request: Request,
    page: PageParam = 1,
    page_size: PageSizeParam = 10,
    current: CurrentUser = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(Review)
        .where(Review.user_id == current.id)
        .options(selectinload(Review.user), selectinload(Review.episode).selectinload(Episode.series))
        .order_by(Review.created_at.desc(), Review.id.desc())
    )
    return paginate(db, stmt, request, page, page_size)
