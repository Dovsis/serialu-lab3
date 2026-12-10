"""
Autentifikacijos priklausomybes (FastAPI dependencies).

Endpoint'as, kuriam reikia prisijungusio naudotojo, prasymas:
    user: CurrentUser = Depends(get_current_user)

Zetonas perduodamas antrasteje:
    Authorization: Bearer <access_token>

Klaidos:
    401 Unauthorized - nera zetono / blogas / pasibaiges / atsauktas (logout)
    403 Forbidden    - zetonas geras, bet nepakanka teisiu (zr. L2-3)
"""
from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import RevokedAccessToken, User, UserRole
from app.schemas import ErrorMessage
from app.security import ACCESS, TokenError, decode_token

# auto_error=False - patys grazinam 401 (FastAPI pagal nutylejima grazintu 403)
bearer_scheme = HTTPBearer(
    auto_error=False,
    description="Access žetonas iš POST /api/auth/login",
)


@dataclass
class CurrentUser:
    """Prisijunges naudotojas: ID ir rolė - IS ZETONO, user - is DB."""

    id: int
    role: str
    jti: str
    expires_at: datetime
    user: User


def unauthorized(detail: str) -> HTTPException:
    # WWW-Authenticate antraste privaloma su 401 (RFC 7235) - nurodo, kaip autentifikuotis
    return HTTPException(
        status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": 'Bearer realm="serialu-api"'},
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> CurrentUser:
    if credentials is None:
        raise unauthorized("Not authenticated")

    # 1. Parasas, galiojimas, issuer, tipas (access)
    try:
        payload = decode_token(credentials.credentials, ACCESS)
    except TokenError as exc:
        raise unauthorized(str(exc))

    # 2. Ar zetonas nebuvo atsauktas (logout)?
    if db.get(RevokedAccessToken, payload["jti"]) is not None:
        raise unauthorized("Token has been revoked")

    # 3. Ar naudotojas dar egzistuoja (galejo buti istrintas)?
    user = db.get(User, int(payload["sub"]))
    if user is None:
        raise unauthorized("User no longer exists")

    return CurrentUser(
        id=user.id,
        role=payload["role"],
        jti=payload["jti"],
        expires_at=datetime.fromtimestamp(payload["exp"], tz=timezone.utc),
        user=user,
    )


# ---------------------------------------------------------------- Autorizacija pagal rolę
def require_roles(*roles: UserRole):
    """
    Priklausomybes "fabrikas": leidzia tik nurodytoms rolėms.
        @router.post(..., dependencies=[Depends(require_roles(UserRole.admin))])

    Nėra zetono / blogas -> 401 (is get_current_user)
    Zetonas geras, bet rolė netinka -> 403
    Rolė imama IS ZETONO - papildomos uzklausos i DB nereikia.
    """
    allowed = {role.value for role in roles}

    def dependency(current: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current.role not in allowed:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current

    return dependency


admin_only = require_roles(UserRole.admin)

# OpenAPI aprasai apsaugotiems endpoint'ams
AUTH_401 = {401: {"model": ErrorMessage, "description": "Neprisijungta arba žetonas negalioja"}}
AUTH_403 = {403: {"model": ErrorMessage, "description": "Nepakanka teisių"}}
AUTH_RESPONSES = {**AUTH_401, **AUTH_403}
