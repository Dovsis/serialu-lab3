"""
Slaptazodziai ir JWT zetonai.

JWT struktura: HEADER.PAYLOAD.SIGNATURE (kiekviena dalis base64url)
  header    {"alg": "HS256", "typ": "JWT"}
  payload   claims (zr. _encode)
  signature HMAC-SHA256(header + "." + payload, SECRET_KEY)

Payload NEUZSIFRUOTAS - ji gali perskaityti bet kas (jwt.io). Todel ten
nededame slaptazodziu ar kitu slaptu duomenu. Bet PAKEISTI jo negalima:
pakeitus bent viena simboli, parasas nebesutampa ir decode() meta klaida.
"""
import uuid
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from app.config import settings

ACCESS = "access"
REFRESH = "refresh"


# ---------------------------------------------------------------- Slaptazodziai
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    raw = password.encode()
    if len(raw) > 72:  # toks slaptazodis negalejo buti uzregistruotas
        return False
    return bcrypt.checkpw(raw, password_hash.encode())


# Naudojama, kai naudotojas nerastas: vis tiek atliekam bcrypt patikra, kad
# atsakymo laikas nesiskirtu ir nebutu galima atspeti, kurie vardai egzistuoja.
DUMMY_HASH = hash_password("dummy-password-for-timing")


# ---------------------------------------------------------------- JWT
class TokenError(Exception):
    """Zetonas blogas, pasibaiges, pakeistas arba ne to tipo."""


def _encode(user_id: int, role: str, token_type: str, lifetime: timedelta) -> tuple[str, str, datetime]:
    now = datetime.now(timezone.utc)
    expires = now + lifetime
    jti = uuid.uuid4().hex
    payload = {
        "sub": str(user_id),        # subject - naudotojo ID (JWT standartas reikalauja string)
        "role": role,               # rolė - autorizacijai be papildomos uzklausos i DB
        "type": token_type,         # "access" arba "refresh" - kad nebutu galima sukeisti
        "jti": jti,                 # unikalus zetono ID - atsaukimui (logout)
        "iss": settings.jwt_issuer, # issuer - kas isdave
        "iat": now,                 # issued at - kada isduotas
        "exp": expires,             # expiration - iki kada galioja
    }
    # CIA zetonas pasirasomas: HMAC-SHA256 su SECRET_KEY is .env
    token = jwt.encode(payload, settings.secret_key, algorithm=settings.jwt_algorithm)
    return token, jti, expires


def create_access_token(user_id: int, role: str) -> tuple[str, str, datetime]:
    """Trumpai galiojantis (15 min) - siunciamas kiekvienoje uzklausoje."""
    return _encode(user_id, role, ACCESS, timedelta(minutes=settings.access_token_expire_minutes))


def create_refresh_token(user_id: int, role: str) -> tuple[str, str, datetime]:
    """Ilgai galiojantis (7 d.) - naudojamas tik naujam access zetonui gauti."""
    return _encode(user_id, role, REFRESH, timedelta(days=settings.refresh_token_expire_days))


def decode_token(token: str, expected_type: str) -> dict:
    """
    Patikrina parasa, galiojima, issuer ir tipa. Grazina payload arba meta TokenError.

    algorithms=[...] - UZFIKSUOTAS algoritmas. Be jo uzpuolikas galetu atsiusti
    zetona su "alg": "none" (be paraso) ir ji butu priimtas.
    """
    try:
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
