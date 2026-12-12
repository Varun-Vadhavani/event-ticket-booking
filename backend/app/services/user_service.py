from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models.user import User
from app.schemas.user import UserCreate
from app.security import hash_password, verify_password

class EmailAlreadyRegisteredError(Exception):
    """Raised when someone registers with an email that already exists."""

def register_user(db: Session, payload: UserCreate) -> User:
    """Create a new user with the default 'user' role.

    Emails are stored lowercase, so 'A@x.com' and 'a@x.com' are the same account.
    The database unique constraint is the source of truth for duplicates.
    """
    user = User(
        name=payload.name,
        email=payload.email.lower(),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise EmailAlreadyRegisteredError(payload.email)
    db.refresh(user)
    return user

class InvalidCredentialsError(Exception):
    """Raised for an unknown email or a wrong password. Callers can't tell which."""

def authenticate_user(db: Session, email: str, password: str) -> User:
    user = db.scalar(select(User).where(User.email == email.lower()))
    if user is None or not verify_password(password, user.password_hash):
        raise InvalidCredentialsError()
    return user