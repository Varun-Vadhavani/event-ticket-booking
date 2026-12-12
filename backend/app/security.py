from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash

from app.config import settings


password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed_password: str) -> bool:
    return password_hash.verify(password, hashed_password)


def create_access_token(user_id: int) -> str:
    """Sign a short-lived token. 'sub' (subject) holds the user id, 'exp' is when it expires."""
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=settings.access_token_expire_minutes
    )
    claims = {"sub": str(user_id), "exp": expires_at}
    return jwt.encode(claims, settings.secret_key, algorithm=settings.jwt_algorithm)

class TokenError(Exception):
    """Raised when a token is malformed, expired, forged or has no usable subject."""

def decode_access_token(token: str) -> int:
    """Verify the signature and expiry, and return the user id stored in the token."""
    try:
        claims = jwt.decode(token, settings.secret_key, algorithms=[settings.jwt_algorithm])
        return int(claims["sub"])
    except (jwt.InvalidTokenError, KeyError, ValueError):
        raise TokenError()