import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import hash_password, verify_password
from app.models.user import User
from app.services.google_auth import GoogleIdentity


class EmailAlreadyRegisteredError(ValueError):
    pass


async def get_user_by_id(session: AsyncSession, user_id: uuid.UUID) -> User | None:
    return await session.scalar(select(User).where(User.id == user_id))


async def register_user(
    session: AsyncSession,
    email: str,
    password: str,
    full_name: str | None = None,
) -> User:
    normalized_email = email.strip().lower()
    existing_user = await session.scalar(select(User.id).where(User.email == normalized_email))
    if existing_user is not None:
        raise EmailAlreadyRegisteredError

    user = User(
        email=normalized_email,
        password_hash=hash_password(password),
        full_name=(full_name or "").strip() or None,
        last_login_at=datetime.now(UTC),
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise EmailAlreadyRegisteredError from exc
    await session.refresh(user)
    return user


async def authenticate_user(session: AsyncSession, email: str, password: str) -> User | None:
    normalized_email = email.strip().lower()
    user = await session.scalar(select(User).where(User.email == normalized_email))
    if user is None or user.password_hash is None:
        return None
    if not verify_password(password, user.password_hash):
        return None
    return user


async def is_google_only_account(session: AsyncSession, email: str) -> bool:
    normalized_email = email.strip().lower()
    user = await session.scalar(select(User).where(User.email == normalized_email))
    return user is not None and user.password_hash is None and user.google_sub is not None


async def record_login(session: AsyncSession, user: User) -> User:
    user.last_login_at = datetime.now(UTC)
    await session.commit()
    await session.refresh(user)
    return user


async def get_or_create_google_user(session: AsyncSession, identity: GoogleIdentity) -> User:
    """Find the account for a verified Google identity, linking by email when needed."""
    user = await session.scalar(select(User).where(User.google_sub == identity.subject))
    if user is None:
        user = await session.scalar(select(User).where(User.email == identity.email))
        if user is None:
            user = User(email=identity.email, password_hash=None)
            session.add(user)
        user.google_sub = identity.subject
    if identity.name and not user.full_name:
        user.full_name = identity.name[:200]
    if identity.picture:
        user.avatar_url = identity.picture[:1024]
    user.last_login_at = datetime.now(UTC)
    try:
        await session.commit()
    except IntegrityError:
        await session.rollback()
        # A concurrent first sign-in created the row; load it instead.
        existing = await session.scalar(select(User).where(User.google_sub == identity.subject))
        if existing is None:
            raise
        return existing
    await session.refresh(user)
    return user


async def update_profile(session: AsyncSession, user: User, full_name: str | None) -> User:
    user.full_name = (full_name or "").strip() or None
    await session.commit()
    await session.refresh(user)
    return user


async def change_password(
    session: AsyncSession,
    user: User,
    current_password: str | None,
    new_password: str,
) -> bool:
    """Set a new password. Accounts that already have one must confirm it first."""
    if user.password_hash is not None and (
        current_password is None or not verify_password(current_password, user.password_hash)
    ):
        return False
    user.password_hash = hash_password(new_password)
    await session.commit()
    return True
