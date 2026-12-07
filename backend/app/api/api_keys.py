# app/api/api_keys.py — Gestion des clés API personnelles et invitations MCP.
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user_dependency
from app.database import get_db
from app.models.user import User
from app.services.api_keys import (
    ALL_SCOPES,
    create_api_key,
    is_guest_user,
    list_api_keys,
    revoke_api_key,
    serialize_api_key,
)

router = APIRouter(prefix="/api-keys", tags=["API Keys & MCP"])


class ApiKeyCreate(BaseModel):
    name: str = Field(default="Clé MCP", min_length=1, max_length=100)
    scopes: list[str] = Field(default_factory=lambda: ["read", "write", "export", "ai", "connectors"])
    expires_in_days: Optional[int] = Field(default=365, ge=1, le=3650)


@router.get("")
async def list_keys(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Liste les clés de l'utilisateur (jamais la valeur secrète)."""
    if is_guest_user(current_user):
        keys = await list_api_keys(db, current_user.id, include_guest=True)
        return {
            "guest": True,
            "keys": [serialize_api_key(key) for key in keys],
            "message": "Session invitée temporaire. Créez un compte pour des clés permanentes.",
        }
    keys = await list_api_keys(db, current_user.id, include_guest=True)
    return {"guest": False, "keys": [serialize_api_key(key) for key in keys]}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_key(
    payload: ApiKeyCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Crée une clé API. La valeur secrète n'est affichée qu'une seule fois."""
    if is_guest_user(current_user):
        raise HTTPException(
            status_code=403,
            detail="Les sessions invitées ne peuvent pas créer de clé permanente. Créez un compte.",
        )

    unknown = [scope for scope in payload.scopes if scope not in ALL_SCOPES]
    if unknown:
        raise HTTPException(status_code=400, detail=f"Scopes inconnus: {', '.join(unknown)}")

    key, raw = await create_api_key(
        db,
        current_user,
        name=payload.name,
        scopes=payload.scopes,
        expires_in_days=payload.expires_in_days,
    )
    data = serialize_api_key(key)
    data["key"] = raw
    data["warning"] = "Copiez cette clé maintenant : elle ne sera plus jamais affichée."
    return data


@router.delete("/{key_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_key(
    key_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    import uuid as uuid_lib

    try:
        key_uuid = uuid_lib.UUID(key_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Identifiant de clé invalide.")
    if not await revoke_api_key(db, current_user.id, key_uuid):
        raise HTTPException(status_code=404, detail="Clé introuvable.")
    return None
