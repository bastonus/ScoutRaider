# app/api/artifacts.py — Stockage temporaire, téléchargement et extraction.
from typing import Any, Optional

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.auth import get_current_user_dependency
from app.database import get_db
from app.models.user import User
from app.services.artifacts import artifact_service, safe_b64decode

router = APIRouter(prefix="/artifacts", tags=["Temporary Artifacts"])


@router.get("")
async def list_artifacts(
    limit: int = Query(50, ge=1, le=200),
    kind: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    items = await artifact_service.list(db, current_user.id, limit=limit, kind=kind)
    return {"count": len(items), "artifacts": items}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_artifact(
    payload: dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Crée un artefact depuis du texte ou du base64."""
    filename = payload.get("filename") or "artifact.txt"
    mime_type = payload.get("mime_type")
    kind = payload.get("kind") or "file"
    if payload.get("content_base64"):
        try:
            content = safe_b64decode(payload["content_base64"])
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
    elif payload.get("text") is not None:
        content = str(payload["text"]).encode("utf-8")
        mime_type = mime_type or "text/plain; charset=utf-8"
    else:
        raise HTTPException(status_code=400, detail="Fournir 'text' ou 'content_base64'.")
    try:
        artifact = await artifact_service.save(
            db,
            current_user.id,
            content,
            filename,
            mime_type,
            kind=kind,
            metadata=payload.get("metadata") or {},
            expires_hours=payload.get("expires_hours"),
        )
    except ValueError as exc:
        raise HTTPException(status_code=413, detail=str(exc))
    data = artifact_service.serialize(artifact)
    if payload.get("include_text") and len(content) <= 200_000:
        try:
            data["text"] = content.decode("utf-8")
        except UnicodeDecodeError:
            pass
    return data


@router.post("/upload", status_code=status.HTTP_201_CREATED)
async def upload_artifact(
    file: UploadFile = File(...),
    kind: str = Form("file"),
    expires_hours: Optional[int] = Form(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    content = await file.read()
    try:
        artifact = await artifact_service.save(
            db,
            current_user.id,
            content,
            file.filename or "upload.bin",
            file.content_type,
            kind=kind,
            expires_hours=expires_hours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=413, detail=str(exc))
    return artifact_service.serialize(artifact)


@router.post("/extract", status_code=status.HTTP_201_CREATED)
async def extract_artifact(
    payload: dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Extrait le contenu d'un PDF/image/SVG/carte/archive/source.

    Fournir soit ``artifact_id`` (artefact déjà stocké), soit ``content_base64``
    / ``text``. Retourne les fichiers générés (textes, images, SVG, index…).
    """
    if payload.get("artifact_id"):
        try:
            import uuid as uuid_lib
            artifact, content = await artifact_service.read_bytes(
                db, uuid_lib.UUID(str(payload["artifact_id"])), current_user.id
            )
        except (ValueError, FileNotFoundError) as exc:
            raise HTTPException(status_code=404, detail=str(exc))
        filename = payload.get("filename") or artifact.filename
        mime_type = payload.get("mime_type") or artifact.mime_type
        source_id = artifact.id
    elif payload.get("content_base64"):
        try:
            content = safe_b64decode(payload["content_base64"])
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        filename = payload.get("filename") or "input.bin"
        mime_type = payload.get("mime_type")
        source_id = None
    elif payload.get("text") is not None:
        content = str(payload["text"]).encode("utf-8")
        filename = payload.get("filename") or "input.txt"
        mime_type = payload.get("mime_type") or "text/plain; charset=utf-8"
        source_id = None
    else:
        raise HTTPException(status_code=400, detail="Fournir 'artifact_id', 'content_base64' ou 'text'.")

    try:
        result = await artifact_service.extract(
            db,
            current_user.id,
            content,
            filename,
            mime_type,
            kind=payload.get("kind"),
            source_artifact_id=source_id,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return result


@router.get("/{artifact_id}")
async def get_artifact(
    artifact_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    import uuid as uuid_lib

    try:
        artifact = await artifact_service.get(db, uuid_lib.UUID(artifact_id), current_user.id)
    except ValueError:
        artifact = None
    if not artifact:
        raise HTTPException(status_code=404, detail="Artefact introuvable ou expiré.")
    return artifact_service.serialize(artifact)


@router.get("/{artifact_id}/download")
async def download_artifact(
    artifact_id: str,
    inline: bool = Query(False),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    import uuid as uuid_lib

    try:
        artifact, content = await artifact_service.read_bytes(
            db, uuid_lib.UUID(artifact_id), current_user.id
        )
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    disposition = "inline" if inline else "attachment"
    return Response(
        content=content,
        media_type=artifact.mime_type,
        headers={
            "Content-Disposition": f'{disposition}; filename="{artifact.filename}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )


@router.delete("/{artifact_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_artifact(
    artifact_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    import uuid as uuid_lib

    try:
        deleted = await artifact_service.delete(db, uuid_lib.UUID(artifact_id), current_user.id)
    except ValueError:
        deleted = False
    if not deleted:
        raise HTTPException(status_code=404, detail="Artefact introuvable.")
    return None


@router.post("/cleanup")
async def cleanup_artifacts(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    removed = await artifact_service.cleanup(db, owner_id=current_user.id)
    return {"removed": removed}
