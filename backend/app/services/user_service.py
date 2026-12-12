from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.user import User
from app.schemas.user import UserCreate
from app.security import hash_password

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