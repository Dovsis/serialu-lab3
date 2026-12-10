from dataclasses import dataclass
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import RevokedAccessToken, User, UserRole
from app.schemas import ErrorMessage
from app.security import ACCESS, TokenError, decode_token

# auto_error=False, kad grazintu 401, o ne 403
bearer_scheme = HTTPBearer(
    auto_error=False,
    description="Access žetonas iš POST /api/auth/login",
)


@dataclass
class CurrentUser:
    id: int
    role: str
    jti: str
    expires_at: datetime
    user: User


def unauthorized(detail: str) -> HTTPException:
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

    try:
        payload = decode_token(credentials.credentials, ACCESS)
    except TokenError as exc:
        raise unauthorized(str(exc))

    # atsauktas per logout
    if db.get(RevokedAccessToken, payload["jti"]) is not None:
        raise unauthorized("Token has been revoked")

    # naudotojas galejo buti istrintas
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


def require_roles(*roles: UserRole):
    allowed = {role.value for role in roles}

    def dependency(current: CurrentUser = Depends(get_current_user)) -> CurrentUser:
        if current.role not in allowed:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail="Insufficient permissions")
        return current

    return dependency


admin_only = require_roles(UserRole.admin)

AUTH_401 = {401: {"model": ErrorMessage, "description": "Neprisijungta arba žetonas negalioja"}}
AUTH_403 = {403: {"model": ErrorMessage, "description": "Nepakanka teisių"}}
AUTH_RESPONSES = {**AUTH_401, **AUTH_403}
