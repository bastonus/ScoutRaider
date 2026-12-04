# app/services/auth.py - Authentication service
from datetime import datetime, timedelta, timezone
from jose import jwt, JWTError
import bcrypt
import hashlib
import secrets
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
import uuid

from app.config import settings
from app.models.user import User
from app.schemas.auth import Token, TokenPayload

# NOTE: on utilise la lib `bcrypt` directement et non passlib.
# passlib 1.7.4 est incompatible avec bcrypt >= 4.1 : son auto-test du backend
# hashe un mot de passe de 255 octets pour detecter le wraparound bug, et bcrypt
# >= 4.1 leve "ValueError: password cannot be longer than 72 bytes" au lieu de
# tronquer silencieusement -> l'echec survient au premier hash/verify.
BCRYPT_ROUNDS = 12
# bcrypt n'utilise que les 72 premiers octets du mot de passe.
BCRYPT_MAX_PASSWORD_BYTES = 72


def _encode_password(password: str) -> bytes:
    """Encode un mot de passe pour bcrypt (max 72 octets, comme bcrypt le fait)."""
    encoded = password.encode("utf-8")
    if b"\x00" in encoded:
        raise ValueError("Le mot de passe ne peut pas contenir de caractère nul")
    return encoded[:BCRYPT_MAX_PASSWORD_BYTES]


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            _encode_password(plain_password),
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        # hash invalide ou mot de passe refuse par bcrypt
        return False


def get_password_hash(password: str) -> str:
    return bcrypt.hashpw(
        _encode_password(password),
        bcrypt.gensalt(rounds=BCRYPT_ROUNDS),
    ).decode("utf-8")


def create_access_token(
    user_id: uuid.UUID,
    expires_delta: timedelta | None = None,
    username: str | None = None,
    email: str | None = None,
) -> str:
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode = {
        "sub": str(user_id),
        "exp": int(expire.timestamp()),
        "iat": int(datetime.now(timezone.utc).timestamp()),
        "type": "access"
    }
    if username:
        to_encode["username"] = username
    if email:
        to_encode["email"] = email
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(user_id: uuid.UUID) -> str:
    expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode = {
        "sub": str(user_id),
        "exp": int(expire.timestamp()),
        "iat": int(datetime.now(timezone.utc).timestamp()),
        "type": "refresh"
    }
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_token(token: str) -> TokenPayload | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return TokenPayload(**payload)
    except JWTError:
        return None


async def get_user_by_email(db: AsyncSession, email: str) -> User | None:
    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def get_user_by_email_case_insensitive(db: AsyncSession, email: str) -> User | None:
    """Recherche un compte par email sans tenir compte de la casse (saisie utilisateur)."""
    normalized = email.strip().lower()
    result = await db.execute(select(User).where(func.lower(User.email) == normalized))
    return result.scalar_one_or_none()


async def get_user_by_username(db: AsyncSession, username: str) -> User | None:
    result = await db.execute(select(User).where(User.username == username))
    return result.scalar_one_or_none()


async def get_user_by_id(db: AsyncSession, user_id: uuid.UUID) -> User | None:
    result = await db.execute(select(User).where(User.id == user_id))
    return result.scalar_one_or_none()


async def authenticate_user(db: AsyncSession, username: str, password: str) -> User | None:
    user = await get_user_by_username(db, username)
    if not user:
        user = await get_user_by_email(db, username)
    if not user:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    if not user.is_active:
        return None
    return user


async def create_user(db: AsyncSession, user_data: dict) -> User:
    user = User(
        username=user_data["username"],
        email=user_data["email"],
        hashed_password=get_password_hash(user_data["password"]),
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


def _hash_verification_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def issue_verification_token(user: User) -> str:
    """Génère un token de vérification à usage unique (seul son hash est stocké)."""
    raw = secrets.token_urlsafe(32)
    user.verification_token_hash = _hash_verification_token(raw)
    user.verification_expires = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(
        hours=settings.EMAIL_VERIFICATION_EXPIRE_HOURS
    )
    return raw


async def verify_email_token(db: AsyncSession, raw_token: str) -> User | None:
    token_hash = _hash_verification_token(raw_token)
    result = await db.execute(select(User).where(User.verification_token_hash == token_hash))
    user = result.scalar_one_or_none()
    if not user:
        return None
    if user.verification_expires and user.verification_expires < datetime.now(timezone.utc).replace(tzinfo=None):
        user.verification_token_hash = None
        user.verification_expires = None
        await db.commit()
        return None
    user.email_verified = True
    # Le token reste valide jusqu'à son expiration : un double clic ou un
    # préchargement par un filtre anti-spam ne casse pas la vérification.
    await db.commit()
    await db.refresh(user)
    return user


def issue_password_reset_token(user: User) -> str:
    """Génère un token de réinitialisation à usage unique (seul son hash est stocké)."""
    raw = secrets.token_urlsafe(32)
    user.password_reset_token_hash = _hash_verification_token(raw)
    user.password_reset_expires = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(
        minutes=settings.PASSWORD_RESET_EXPIRE_MINUTES
    )
    return raw


async def reset_password_with_token(
    db: AsyncSession, raw_token: str, new_password: str
) -> User | None:
    """Consomme un token de réinitialisation et remplace le mot de passe."""
    token_hash = _hash_verification_token(raw_token)
    result = await db.execute(
        select(User).where(User.password_reset_token_hash == token_hash)
    )
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        return None
    if (
        user.password_reset_expires is None
        or user.password_reset_expires < datetime.now(timezone.utc).replace(tzinfo=None)
    ):
        user.password_reset_token_hash = None
        user.password_reset_expires = None
        await db.commit()
        return None

    user.hashed_password = get_password_hash(new_password)
    user.password_reset_token_hash = None
    user.password_reset_expires = None
    await db.commit()
    await db.refresh(user)
    return user


async def update_last_login(db: AsyncSession, user: User) -> None:
    # Les colonnes DateTime du modele sont naives (TIMESTAMP WITHOUT TIME ZONE) :
    # on stocke donc de l'UTC naive, sinon Postgres refuse le melange
    # ("can't subtract offset-naive and offset-aware datetimes") et le login echoue.
    user.last_login = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.commit()