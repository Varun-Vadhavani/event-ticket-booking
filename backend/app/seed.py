"""Create the first admin account.

Run from backend/:   python -m app.seed
Reads ADMIN_EMAIL and ADMIN_PASSWORD from the environment or backend/.env.
"""

from pydantic import EmailStr, TypeAdapter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.database import SessionLocal
from app.models.user import User
from app.security import hash_password

MIN_PASSWORD_LENGTH = 8  # the same rule registration enforces


def create_admin(db: Session, email: str, password: str, name: str = "Admin") -> User:
    """Make sure an admin with this email exists. Safe to run repeatedly.

    An existing user is promoted and keeps their current password, so re-running
    this can never be used to overwrite someone's password.
    """
    email = TypeAdapter(EmailStr).validate_python(email.strip()).lower()

    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        if len(password) < MIN_PASSWORD_LENGTH:
            raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters")
        user = User(name=name, email=email, password_hash=hash_password(password))
        db.add(user)

    user.role = "admin"
    db.commit()
    db.refresh(user)
    return user


def main() -> None:
    if not settings.admin_email or not settings.admin_password:
        raise SystemExit("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env or the environment.")
    with SessionLocal() as db:
        admin = create_admin(db, settings.admin_email, settings.admin_password)
    print(f"Admin ready: {admin.email}")


if __name__ == "__main__":
    main()