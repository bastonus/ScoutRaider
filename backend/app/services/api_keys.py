"""API key & temporary guest session service.

Keys are never stored in clear text: only a SHA-256 digest and a short public
prefix are persisted. A key can be used anywhere a Bearer token is accepted.
"""
from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Iterable, Optional

from sqlalchemy import select, delete, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models.integration import ApiKey
from app.models.user import User
from app.services.auth import get_password_hash

KEY_PREFIX_ACCOUNT = "sr_live_"
KEY_PREFIX_GUEST = "sr_guest_"
GUEST_EMAIL_DOMAIN = "guest.scoutraider.local"

DEFAULT_ACCOUNT_SCOPES = ["read", "write", "export", "ai", "connectors"]
GUEST_SCOPES = ["read", "write", "export", "ai", "connectors"]
ALL_SCOPES = {"read", "write", "export", "ai", "connectors", "keys", "admin", "*"}


def _utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def hash_api_key(raw: str) -> str:
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def normalize_scopes(scopes: Optional[Iterable[str]]) -> list[str]:
    if not scopes:
        return list(DEFAULT_ACCOUNT_SCOPES)
    cleaned = []
    for scope in scopes:
        value = str(scope).strip().lower()
        if value and value in ALL_SCOPES and value not in cleaned:
            cleaned.append(value)
    if "*" in cleaned:
        return ["*"]
    return cleaned or list(DEFAULT_ACCOUNT_SCOPES)


def generate_api_key(is_guest: bool = False) -> tuple[str, str, str]:
    """Return (raw_key, prefix, key_hash)."""
    prefix_base = KEY_PREFIX_GUEST if is_guest else KEY_PREFIX_ACCOUNT
    raw = prefix_base + secrets.token_urlsafe(32)
    # Short public identifier used to recognise the key in a UI.
    prefix = raw[:16]
    return raw, prefix, hash_api_key(raw)


async def create_api_key(
    db: AsyncSession,
    user: User,
    name: str = "Clé MCP",
    scopes: Optional[Iterable[str]] = None,
    expires_in_days: Optional[int] = None,
    is_guest: bool = False,
    commit: bool = True,
) -> tuple[ApiKey, str]:
    raw, prefix, digest = generate_api_key(is_guest=is_guest)
    expires_at = None
    if expires_in_days:
        expires_at = _utc_now() + timedelta(days=max(1, int(expires_in_days)))
    key = ApiKey(
        user_id=user.id,
        name=(name or "Clé MCP").strip()[:100],
        prefix=prefix,
        key_hash=digest,
        scopes=",".join(normalize_scopes(scopes)),
        is_active=True,
        is_guest=is_guest,
        expires_at=expires_at,
    )
    db.add(key)
    await db.flush()
    if commit:
        await db.commit()
        await db.refresh(key)
    return key, raw


async def resolve_api_key(db: AsyncSession, raw_key: str) -> Optional[User]:
    """Resolve a raw API key to its user, enforcing active/expiry flags."""
    if not raw_key:
        return None
    digest = hash_api_key(raw_key.strip())
    result = await db.execute(select(ApiKey).where(ApiKey.key_hash == digest))
    key = result.scalar_one_or_none()
    if not key or not key.is_active:
        return None
    if key.expires_at and key.expires_at < _utc_now():
        key.is_active = False
        await db.flush()
        return None

    user_result = await db.execute(select(User).where(User.id == key.user_id))
    user = user_result.scalar_one_or_none()
    if not user or not user.is_active:
        return None

    key.last_used_at = _utc_now()
    # Commit so connector-status polling can observe the first Claude/MCP hit
    # even for read-only tools that do not otherwise write to the database.
    await db.commit()
    return user


async def get_api_key_for_user(db: AsyncSession, raw_key: str) -> Optional[ApiKey]:
    digest = hash_api_key(raw_key.strip())
    result = await db.execute(select(ApiKey).where(ApiKey.key_hash == digest))
    return result.scalar_one_or_none()


async def list_api_keys(db: AsyncSession, user_id, include_guest: bool = True) -> list[ApiKey]:
    query = select(ApiKey).where(ApiKey.user_id == user_id).order_by(ApiKey.created_at.desc())
    if not include_guest:
        query = query.where(ApiKey.is_guest == False)  # noqa: E712
    result = await db.execute(query)
    return list(result.scalars().all())


async def revoke_api_key(db: AsyncSession, user_id, key_id) -> bool:
    result = await db.execute(
        select(ApiKey).where(ApiKey.id == key_id, ApiKey.user_id == user_id)
    )
    key = result.scalar_one_or_none()
    if not key:
        return False
    key.is_active = False
    await db.commit()
    return True


def serialize_api_key(key: ApiKey) -> dict:
    return {
        "id": str(key.id),
        "name": key.name,
        "prefix": key.prefix,
        "scopes": key.scope_list,
        "is_active": key.is_active,
        "is_guest": key.is_guest,
        "expires_at": key.expires_at.isoformat() if key.expires_at else None,
        "last_used_at": key.last_used_at.isoformat() if key.last_used_at else None,
        "created_at": key.created_at.isoformat() if key.created_at else None,
    }


def is_guest_user(user: Optional[User]) -> bool:
    if not user:
        return False
    email = (user.email or "").lower()
    username = (user.username or "").lower()
    return email.endswith("@" + GUEST_EMAIL_DOMAIN) or username.startswith("guest_")


async def cleanup_expired_guests(db: AsyncSession, grace_hours: int = 2) -> int:
    """Delete guest accounts whose keys have all expired (cascades their data).

    Files on disk are removed best-effort. Returns the number of deleted users.
    """
    now = _utc_now()
    cutoff = now - timedelta(hours=int(settings.MCP_GUEST_TTL_HOURS) + max(1, grace_hours))
    candidates = (
        await db.execute(
            select(User.id).where(
                User.username.like("guest_%"),
                User.created_at < cutoff,
            )
        )
    ).scalars().all()
    if not candidates:
        return 0

    active_users = set(
        (
            await db.execute(
                select(ApiKey.user_id).where(
                    ApiKey.user_id.in_(candidates),
                    ApiKey.is_active == True,  # noqa: E712
                    or_(ApiKey.expires_at.is_(None), ApiKey.expires_at > now),
                )
            )
        ).scalars().all()
    )
    to_delete = [user_id for user_id in candidates if user_id not in active_users]
    if not to_delete:
        return 0

    try:
        from app.services.artifacts import artifact_service
        for user_id in to_delete:
            owner_dir = artifact_service.root / str(user_id)
            if owner_dir.exists():
                import shutil
                shutil.rmtree(owner_dir, ignore_errors=True)
    except Exception:
        pass

    await db.execute(delete(User).where(User.id.in_(to_delete)))
    await db.commit()
    return len(to_delete)


async def create_guest_session(
    db: AsyncSession,
    ttl_hours: Optional[int] = None,
    label: Optional[str] = None,
) -> tuple[User, ApiKey, str, datetime]:
    """Create a disposable account + temp API key. No email/password required."""
    if not settings.MCP_ALLOW_GUEST:
        raise PermissionError("Les sessions invitées sont désactivées sur ce serveur.")

    ttl = max(1, min(int(ttl_hours or settings.MCP_GUEST_TTL_HOURS), 168))
    expires_at = _utc_now() + timedelta(hours=ttl)

    # Opportunistic cleanup keeps the database and temp storage bounded.
    try:
        await cleanup_expired_guests(db)
    except Exception:
        await db.rollback()

    # Ensure a unique pseudonym even under concurrent calls.
    for _ in range(5):
        suffix = secrets.token_hex(8)
        username = f"guest_{suffix}"
        email = f"guest_{suffix}@{GUEST_EMAIL_DOMAIN}"
        existing = await db.execute(
            select(User).where((User.username == username) | (User.email == email))
        )
        if existing.scalar_one_or_none() is None:
            break
    else:  # pragma: no cover - astronomically unlikely
        raise RuntimeError("Impossible de générer un identifiant invité unique.")

    user = User(
        username=username,
        email=email,
        hashed_password=get_password_hash(secrets.token_urlsafe(32)),
        email_verified=True,
        is_active=True,
        is_superuser=False,
    )
    db.add(user)
    await db.flush()

    key, raw = await create_api_key(
        db,
        user,
        name=(label or "Session invitée MCP")[:100],
        scopes=GUEST_SCOPES,
        expires_in_days=None,
        is_guest=True,
        commit=False,
    )
    key.expires_at = expires_at
    await db.commit()
    await db.refresh(user)
    await db.refresh(key)
    return user, key, raw, expires_at
