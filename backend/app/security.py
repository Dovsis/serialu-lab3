import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from app.config import settings

ACCESS = "access"
REFRESH = "refresh"


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    raw = password.encode()
    if len(raw) > 72:
        return False
    return bcrypt.checkpw(raw, password_hash.encode())


# kai naudotojo nera - kad atsakymo laikas nesiskirtu
DUMMY_HASH = hash_password("dummy-password-for-timing")


class TokenError(Exception):
    pass


def _encode(user_id: int, role: str, token_type: str, lifetime: timedelta) -> tuple[str, str, datetime]:
    now = datetime.now(timezone.utc)
    expires = now + lifetime
    jti = uuid.uuid4().hex
    payload = {
        "sub": str(user_id),  # naudotojo ID
        "role": role,
        "type": token_type,
        "jti": jti,  # logout'ui
        "iss": settings.jwt_issuer,
        "iat": now,
        "exp": expires,
    }
    # pasirasymas (HS256)
    token = jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)
    return token, jti, expires


def create_access_token(user_id: int, role: str) -> tuple[str, str, datetime]:
    return _encode(user_id, role, ACCESS, timedelta(minutes=settings.access_token_expire_minutes))


def create_refresh_token(user_id: int, role: str) -> tuple[str, str, datetime]:
    return _encode(user_id, role, REFRESH, timedelta(days=settings.refresh_token_expire_days))


def decode_token(token: str, expected_type: str) -> dict:
    try:
        # algorithms nurodytas, kad nepriimtu alg=none
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=[settings.jwt_algorithm],
            issuer=settings.jwt_issuer,
            options={"require": ["sub", "role", "type", "jti", "iss", "iat", "exp"]},
        )
    except jwt.ExpiredSignatureError as exc:
        raise TokenError("Token has expired") from exc
    except jwt.InvalidTokenError as exc:
        raise TokenError("Invalid token") from exc

    if payload["type"] != expected_type:
        raise TokenError("Invalid token type")
    return payload
