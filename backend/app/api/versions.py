# app/api/versions.py — Versioning Yjs & instantanés JSON d'un document.
from typing import Any, Dict, Optional

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user_dependency
from app.api.projects import _access_role, _to_uuid
from app.database import get_db
from app.models.document import Document
from app.models.user import User
from app.services.yjs_versions import (
    append_yjs_update,
    diff_versions,
    get_version,
    list_versions,
    list_yjs_updates,
    record_version,
    restore_version,
)

router = APIRouter(prefix="/projects", tags=["versions"])


async def _load_document(
    db: AsyncSession,
    project_id: str,
    current_user: User,
    write: bool = False,
) -> tuple[Document, str]:
    document = (
        await db.execute(
            select(Document).where(
                Document.id == _to_uuid(project_id),
                Document.is_deleted == False,  # noqa: E712
            )
        )
    ).scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable.")
    role = await _access_role(db, document, current_user)
    if not role:
        raise HTTPException(status_code=403, detail="Accès refusé à ce projet.")
    if write and role == "viewer":
        raise HTTPException(status_code=403, detail="Droits d'édition requis.")
    return document, role


@router.get("/{project_id}/versions")
async def get_project_versions(
    project_id: str,
    limit: int = Query(50, ge=1, le=500),
    include_updates: bool = Query(False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Historique des versions (instantanés JSON + updates Yjs)."""
    document, _ = await _load_document(db, project_id, current_user)
    versions = await list_versions(db, document.id, limit=limit, include_updates=include_updates)
    return {
        "project_id": str(document.id),
        "current_version": document.version,
        "count": len(versions),
        "versions": versions,
    }


@router.get("/{project_id}/versions/diff")
async def compare_project_versions(
    project_id: str,
    from_version: int = Query(..., alias="from", ge=1),
    to_version: int = Query(..., alias="to", ge=1),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    document, _ = await _load_document(db, project_id, current_user)
    try:
        return await diff_versions(db, document.id, from_version, to_version)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))


@router.get("/{project_id}/versions/{version_number}")
async def get_project_version(
    project_id: str,
    version_number: int,
    include_state: bool = Query(True),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    document, _ = await _load_document(db, project_id, current_user)
    version = await get_version(db, document.id, version_number, include_state=include_state)
    if not version:
        raise HTTPException(status_code=404, detail="Version introuvable.")
    return {
        "id": str(version.id),
        "project_id": str(document.id),
        "version": version.version,
        "kind": version.kind,
        "label": version.label,
        "state": version.state if include_state else None,
        "yjs_update": version.yjs_update,
        "state_vector": version.state_vector,
        "content_hash": version.content_hash,
        "created_by": str(version.created_by) if version.created_by else None,
        "created_at": version.created_at.isoformat() if version.created_at else None,
        "meta": version.meta or {},
    }


@router.post("/{project_id}/versions", status_code=201)
async def create_project_version(
    project_id: str,
    payload: Dict[str, Any] = Body(default_factory=dict),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Crée un instantané manuel (et accepte un update Yjs base64)."""
    document, _ = await _load_document(db, project_id, current_user, write=True)
    state = payload.get("state")
    if state is None and not payload.get("yjs_update"):
        state = document.json_data
    version = await record_version(
        db,
        document,
        state,
        created_by=current_user.id,
        kind=payload.get("kind", "manual"),
        label=payload.get("label"),
        yjs_update=payload.get("yjs_update"),
        state_vector=payload.get("state_vector"),
        meta=payload.get("meta") or {},
        dedupe=False,
        commit=True,
    )
    return {
        "id": str(version.id),
        "version": version.version,
        "kind": version.kind,
        "label": version.label,
        "content_hash": version.content_hash,
        "created_at": version.created_at.isoformat() if version.created_at else None,
    }


@router.post("/{project_id}/versions/{version_number}/restore")
async def restore_project_version(
    project_id: str,
    version_number: int,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    document, _ = await _load_document(db, project_id, current_user, write=True)
    try:
        restored = await restore_version(
            db, document, version_number, created_by=current_user.id
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return {
        "project_id": str(document.id),
        "restored_from": version_number,
        "new_version": restored.version,
        "document_version": document.version,
        "title": document.title,
    }


@router.post("/{project_id}/yjs/updates", status_code=201)
async def append_project_yjs_update(
    project_id: str,
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Ajoute un update Yjs (base64) au journal de version du document."""
    document, _ = await _load_document(db, project_id, current_user, write=True)
    update = payload.get("yjs_update") or payload.get("update")
    if not update:
        raise HTTPException(status_code=400, detail="Champ 'yjs_update' requis (base64).")
    try:
        version = await append_yjs_update(
            db,
            document,
            update,
            state=payload.get("state"),
            state_vector=payload.get("state_vector"),
            created_by=current_user.id,
            label=payload.get("label"),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return {
        "id": str(version.id),
        "version": version.version,
        "kind": version.kind,
        "content_hash": version.content_hash,
        "created_at": version.created_at.isoformat() if version.created_at else None,
    }


@router.get("/{project_id}/yjs/updates")
async def get_project_yjs_updates(
    project_id: str,
    limit: int = Query(200, ge=1, le=2000),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    document, _ = await _load_document(db, project_id, current_user)
    return await list_yjs_updates(db, document.id, limit=limit)
