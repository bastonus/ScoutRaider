# app/api/projects.py - Routes pour projets et synchronisation cloud (compatibilité frontend)
from fastapi import APIRouter, Depends, HTTPException, Body, Header
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from datetime import datetime, timezone
import uuid
import secrets
import re
import html as html_lib
from typing import Any, Dict, List, Optional

from app.database import get_db
from app.models.document import Document, ShareLink, DocumentShare, DocumentAccessRequest
from app.models.user import User
from app.api.auth import get_current_user_dependency, get_current_user_optional
from app.services.email import (
    send_access_request_email,
    send_access_request_ack_email,
    send_access_request_decision_email,
    send_collaborator_added_email,
    send_collaborator_removed_email,
)
from app.services.yjs_versions import record_version

router = APIRouter(prefix="/projects", tags=["projects"])


def _normalize_role(raw: Optional[str]) -> str:
    """Normalise les rôles historiques (`read`/`edit`) vers viewer/editor/owner."""
    value = (raw or "").lower()
    if value == "owner":
        return "owner"
    if value in ("editor", "edit", "write"):
        return "editor"
    return "viewer"


def _active_share_link(document: Document) -> Optional[ShareLink]:
    return next((sl for sl in document.share_links if not sl.is_revoked), None)


async def _collaborator_role(db: AsyncSession, document_id: uuid.UUID, user_id: Optional[uuid.UUID]) -> Optional[str]:
    if not user_id:
        return None
    result = await db.execute(
        select(DocumentShare.role).where(
            DocumentShare.document_id == document_id,
            DocumentShare.user_id == user_id,
        )
    )
    role = result.scalar_one_or_none()
    return _normalize_role(role) if role else None


async def _access_role(db: AsyncSession, document: Document, user: Optional[User]) -> Optional[str]:
    """Rôle d'un utilisateur sur un document, ou None s'il n'a aucun accès."""
    if user and document.owner_id == user.id:
        return "owner"
    collaborator_role = await _collaborator_role(db, document.id, user.id if user else None)
    if collaborator_role:
        return collaborator_role
    link = _active_share_link(document)
    if link:
        return _normalize_role(link.permissions)
    return None


async def _find_user_by_email(db: AsyncSession, email: Optional[str]) -> Optional[User]:
    if not email:
        return None
    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def _upsert_collaborator(db: AsyncSession, document_id: uuid.UUID, user_id: uuid.UUID, role: str) -> DocumentShare:
    role = _normalize_role(role)
    if role == "owner":
        role = "editor"
    result = await db.execute(
        select(DocumentShare).where(
            DocumentShare.document_id == document_id,
            DocumentShare.user_id == user_id,
        )
    )
    share = result.scalar_one_or_none()
    if share:
        share.role = role
    else:
        share = DocumentShare(document_id=document_id, user_id=user_id, role=role)
        db.add(share)
    return share


def _to_uuid(val: Any) -> uuid.UUID:
    """Convert string or UUID to uuid.UUID deterministically."""
    if isinstance(val, uuid.UUID):
        return val
    try:
        return uuid.UUID(str(val))
    except (ValueError, TypeError, AttributeError):
        return uuid.uuid5(uuid.NAMESPACE_DNS, str(val))


_TAG_RE = re.compile(r"<[^>]+>")


def _plain_text(value: Any) -> str:
    """Extrait un texte lisible depuis un champ HTML ou texte brut."""
    if not isinstance(value, str):
        return ""
    text = html_lib.unescape(_TAG_RE.sub(" ", value))
    return re.sub(r"\s+", " ", text).strip()


def _preview_excerpt(state: Any, max_len: int = 420) -> str:
    """Début lisible du carnet, destiné à l'aperçu des cartes projet."""
    if not isinstance(state, dict):
        return ""
    steps: List[Any] = []
    carnet_steps = state.get("carnet_steps")
    if isinstance(carnet_steps, list):
        steps.extend(carnet_steps)
    itineraries = state.get("itineraries")
    if isinstance(itineraries, list):
        for itin in itineraries:
            if isinstance(itin, dict) and isinstance(itin.get("carnet_steps"), list):
                steps.extend(itin["carnet_steps"])

    parts: List[str] = []
    total = 0
    for step in steps:
        if not isinstance(step, dict):
            continue
        text = ""
        for key in ("solutionText", "encodedText", "text", "content", "html"):
            candidate = _plain_text(step.get(key))
            if candidate:
                text = candidate
                break
        if not text or text in parts:
            continue
        parts.append(text)
        total += len(text)
        if total >= max_len:
            break
    return " ".join(parts)[:max_len]


def _is_state_empty(state: Any) -> bool:
    """Helper to detect if a project state contains any real content."""
    if not isinstance(state, dict):
        return True
    routes = state.get("routes") or []
    stages = state.get("stages") or []
    poly_steps = state.get("polygonal_steps") or []
    point_ann = state.get("point_annotations") or []
    area_ann = state.get("area_annotations") or []
    draw_ann = state.get("draw_annotations") or []
    text_ann = state.get("text_annotations") or []
    carnet = state.get("carnet_steps") or {}
    itins = state.get("itineraries") or []
    itin_has_content = any(
        (it.get("stages") or it.get("routes") or it.get("polygonal_steps"))
        for it in itins if isinstance(it, dict)
    )
    return not (routes or stages or poly_steps or point_ann or area_ann or draw_ann or text_ann or carnet or itin_has_content)


@router.get("", response_model=List[Dict[str, Any]])
async def list_projects(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Lister tous les projets de l'utilisateur pour ProjectsHomePage et synchronisation."""
    result = await db.execute(
        select(Document)
        .options(selectinload(Document.share_links))
        .where(Document.owner_id == current_user.id, Document.is_deleted == False)
        .order_by(Document.updated_at.desc())
    )
    documents = result.scalars().all()

    shared_result = await db.execute(
        select(Document, DocumentShare.role)
        .join(DocumentShare, DocumentShare.document_id == Document.id)
        .options(selectinload(Document.share_links), selectinload(Document.owner))
        .where(DocumentShare.user_id == current_user.id, Document.is_deleted == False)
        .order_by(Document.updated_at.desc())
    )
    shared_rows = shared_result.all()

    projects = []
    has_deletes = False
    for doc in documents:
        clean_title = (doc.title or "").strip()
        if (not clean_title or clean_title == "Document sans titre") and _is_state_empty(doc.json_data):
            doc.is_deleted = True
            has_deletes = True
            continue

        share_token = None
        for sl in doc.share_links:
            if not sl.is_revoked:
                share_token = sl.token
                break

        projects.append({
            "id": str(doc.id),
            "title": doc.title,
            "share_token": share_token,
            "is_public": bool(share_token),
            "public_role": "viewer",
            "owner_id": str(doc.owner_id),
            "owner_username": current_user.username,
            "role": "owner",
            "is_owner": True,
            "preview_text": _preview_excerpt(doc.json_data),
            "created_at": doc.created_at.isoformat() if doc.created_at else "",
            "updated_at": doc.updated_at.isoformat() if doc.updated_at else ""
        })

    shared_ids = {str(doc.id) for doc in documents}
    for doc, role in shared_rows:
        if str(doc.id) in shared_ids or doc.owner_id == current_user.id:
            continue
        share_token = None
        for sl in doc.share_links:
            if not sl.is_revoked:
                share_token = sl.token
                break
        projects.append({
            "id": str(doc.id),
            "title": doc.title,
            "share_token": share_token,
            "is_public": bool(share_token),
            "public_role": "viewer",
            "owner_id": str(doc.owner_id),
            "owner_username": doc.owner.username if doc.owner else "Propriétaire",
            "role": _normalize_role(role),
            "is_owner": False,
            "preview_text": _preview_excerpt(doc.json_data),
            "created_at": doc.created_at.isoformat() if doc.created_at else "",
            "updated_at": doc.updated_at.isoformat() if doc.updated_at else ""
        })

    projects.sort(key=lambda p: p.get("updated_at") or "", reverse=True)

    if has_deletes:
        await db.commit()

    return projects


@router.post("", response_model=Dict[str, Any])
async def save_project(
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Créer ou mettre à jour un projet (CloudAuthService.saveProject)."""
    raw_id = payload.get("id")
    title = (payload.get("title") or "").strip() or "Document sans titre"
    state = payload.get("state") or {}
    expected_version_raw = payload.get("expected_version")
    expected_version: Optional[int] = None
    if expected_version_raw is not None:
        try:
            expected_version = int(expected_version_raw)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="expected_version invalide.")

    # Refuse to auto-create empty ghost projects with default title
    if not raw_id and title == "Document sans titre" and _is_state_empty(state):
        raise HTTPException(
            status_code=400,
            detail="Impossible de créer un document vide sans titre ni contenu."
        )

    document: Optional[Document] = None
    if raw_id:
        doc_uuid = _to_uuid(raw_id)
        result = await db.execute(
            select(Document)
            .options(selectinload(Document.share_links))
            .where(Document.id == doc_uuid, Document.is_deleted == False)
        )
        document = result.scalar_one_or_none()
        if document and document.owner_id != current_user.id:
            # Un collaborateur « éditeur » (ou un lien public d'édition) peut
            # enregistrer ; un lecteur non.
            role = await _collaborator_role(db, document.id, current_user.id)
            link = _active_share_link(document)
            public_editor = bool(link and _normalize_role(link.permissions) == "editor")
            if role != "editor" and not public_editor:
                raise HTTPException(
                    status_code=403,
                    detail="Vous n'avez pas les droits d'édition sur ce document."
                )

    if document:
        if expected_version is not None and document.version != expected_version:
            raise HTTPException(
                status_code=409,
                detail={
                    "error": "version_conflict",
                    "message": "Le document a été modifié par un autre utilisateur.",
                    "current_version": document.version,
                    "updated_at": document.updated_at.isoformat() if document.updated_at else "",
                },
            )
        document.title = title
        document.json_data = state
        document.version += 1
        document.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)
    elif raw_id:
        # Un identifiant a été fourni mais le document n'existe pas (ou plus) :
        # refuser plutôt que de créer une copie locale qui remplacerait
        # silencieusement le document partagé.
        raise HTTPException(
            status_code=403,
            detail="Document introuvable ou non modifiable : impossible de l'enregistrer sous cet identifiant."
        )
    else:
        new_id = uuid.uuid4()
        document = Document(
            id=new_id,
            owner_id=current_user.id,
            title=title,
            json_data=state,
            version=1,
            created_at=datetime.now(timezone.utc).replace(tzinfo=None),
            updated_at=datetime.now(timezone.utc).replace(tzinfo=None)
        )
        db.add(document)

    # Versioning Yjs : chaque sauvegarde crée un instantané JSON (dédupliqué)
    # et journalise l'update Yjs fourni par le client, s'il y en a un.
    await db.flush()
    try:
        await record_version(
            db,
            document,
            document.json_data,
            created_by=current_user.id,
            kind="autosave",
            label="Sauvegarde",
            yjs_update=payload.get("yjs_update"),
            state_vector=payload.get("state_vector"),
            dedupe=True,
            commit=False,
        )
    except Exception:
        # Le versioning ne doit jamais empêcher la sauvegarde du document.
        pass

    await db.commit()
    await db.refresh(document)

    share_token = None
    for sl in getattr(document, "share_links", []):
        if not sl.is_revoked:
            share_token = sl.token
            break

    return {
        "id": str(document.id),
        "title": document.title,
        "state": document.json_data,
        "share_token": share_token,
        "role": "owner",
        "is_owner": True,
        "created_at": document.created_at.isoformat() if document.created_at else "",
        "updated_at": document.updated_at.isoformat() if document.updated_at else "",
        "version": document.version,
    }


@router.get("/shared/{identifier}")
async def access_shared_project(
    identifier: str,
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    """Accède à un projet partagé via son token, son UUID, ou une invitation nominative."""
    result = await db.execute(
        select(ShareLink)
        .options(selectinload(ShareLink.document).selectinload(Document.owner))
        .where(ShareLink.token == identifier, ShareLink.is_revoked == False)
    )
    link = result.scalar_one_or_none()

    document: Optional[Document] = None
    is_owner = False
    effective_role: Optional[str] = None

    if link:
        # Vérifier expiration
        if link.expires_at and datetime.now(timezone.utc).replace(tzinfo=None) > link.expires_at:
            raise HTTPException(status_code=410, detail="Lien de partage expiré")

        link.access_count += 1
        link.last_accessed_at = datetime.now(timezone.utc).replace(tzinfo=None)
        await db.commit()

        document = link.document
        is_owner = bool(current_user and document.owner_id == current_user.id)
        effective_role = "owner" if is_owner else _normalize_role(link.permissions)
    else:
        # Try finding if identifier is a project UUID
        try:
            doc_uuid = _to_uuid(identifier)
            res_doc = await db.execute(
                select(Document)
                .options(selectinload(Document.share_links), selectinload(Document.owner))
                .where(Document.id == doc_uuid, Document.is_deleted == False)
            )
            document = res_doc.scalar_one_or_none()
        except Exception:
            document = None

        if document:
            effective_role = await _access_role(db, document, current_user)
            is_owner = effective_role == "owner"
            link = _active_share_link(document)

    if not document:
        raise HTTPException(status_code=404, detail="Lien de partage invalide ou révoqué")

    if not effective_role:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "access_denied",
                "project_id": str(document.id),
                "project_title": document.title,
                "owner_username": document.owner.username if document.owner else "le propriétaire",
                "requires_auth": current_user is None,
                "message": "Vous n'avez pas l'autorisation d'ouvrir ce document."
            }
        )

    return {
        "id": str(document.id),
        "title": document.title,
        "state": document.json_data,
        "role": effective_role,
        "is_owner": is_owner,
        "share_token": link.token if link else "",
        "updated_at": document.updated_at.isoformat() if document.updated_at else "",
        "version": document.version,
    }


@router.get("/{project_id}", response_model=Dict[str, Any])
async def get_project(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Récupérer un projet spécifique (CloudAuthService.getProject)."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document)
        .options(selectinload(Document.share_links), selectinload(Document.owner))
        .where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")

    is_owner = (document.owner_id == current_user.id)
    role = await _access_role(db, document, current_user)
    if not role:
        raise HTTPException(
            status_code=403,
            detail={
                "error": "access_denied",
                "project_id": str(document.id),
                "project_title": document.title,
                "owner_username": document.owner.username if document.owner else "le propriétaire",
                "requires_auth": False,
                "message": "Vous n'avez pas l'autorisation d'ouvrir ce projet."
            }
        )

    share_token = None
    for sl in document.share_links:
        if not sl.is_revoked:
            share_token = sl.token
            break

    return {
        "id": str(document.id),
        "title": document.title,
        "state": document.json_data,
        "role": role,
        "is_owner": is_owner,
        "owner_id": str(document.owner_id),
        "owner_username": document.owner.username if document.owner else "",
        "share_token": share_token,
        "created_at": document.created_at.isoformat() if document.created_at else "",
        "updated_at": document.updated_at.isoformat() if document.updated_at else "",
        "version": document.version,
    }


@router.delete("/{project_id}")
async def delete_project(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Supprimer un projet (soft-delete)."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).where(Document.id == doc_uuid, Document.owner_id == current_user.id, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")

    document.is_deleted = True
    document.deleted_at = datetime.now(timezone.utc).replace(tzinfo=None)
    await db.commit()

    return {"success": True, "id": str(document.id)}


@router.get("/{project_id}/share")
async def get_project_sharing(
    project_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Détails de partage d'un projet."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document)
        .options(selectinload(Document.share_links), selectinload(Document.owner))
        .where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")

    is_owner = document.owner_id == current_user.id
    if not is_owner and not await _access_role(db, document, current_user):
        raise HTTPException(status_code=403, detail="Accès non autorisé aux autorisations de ce projet")

    active_link = _active_share_link(document)

    collaborators_result = await db.execute(
        select(DocumentShare, User)
        .join(User, User.id == DocumentShare.user_id)
        .where(DocumentShare.document_id == document.id)
        .order_by(DocumentShare.created_at.asc())
    )
    collaborators = [
        {
            "share_id": str(share.id),
            "user_id": str(user.id),
            "username": user.username,
            "email": user.email,
            "role": _normalize_role(share.role),
            "created_at": share.created_at.isoformat() if share.created_at else "",
        }
        for share, user in collaborators_result.all()
    ]

    access_requests = []
    if is_owner:
        requests_result = await db.execute(
            select(DocumentAccessRequest)
            .where(
                DocumentAccessRequest.document_id == document.id,
                DocumentAccessRequest.status == "pending",
            )
            .order_by(DocumentAccessRequest.created_at.desc())
        )
        access_requests = [
            {
                "id": str(req.id),
                "project_id": str(req.document_id),
                "requester_user_id": str(req.requester_user_id) if req.requester_user_id else None,
                "requester_name": req.requester_name,
                "requester_email": req.requester_email,
                "message": req.message,
                "status": req.status,
                "created_at": req.created_at.isoformat() if req.created_at else "",
            }
            for req in requests_result.scalars().all()
        ]

    return {
        "project_id": str(document.id),
        "title": document.title,
        "share_token": active_link.token if active_link else "",
        "is_public": active_link is not None,
        "public_role": _normalize_role(active_link.permissions) if active_link else "viewer",
        "is_owner": is_owner,
        "owner": {
            "id": str(document.owner_id),
            "username": document.owner.username if document.owner else current_user.username,
        },
        "collaborators": collaborators,
        "access_requests": access_requests,
    }


@router.post("/{project_id}/public-access")
async def update_project_public_access(
    project_id: str,
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Modifier l'accès général (public/limité) et le rôle (viewer/editor)."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).options(selectinload(Document.share_links))
        .where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()

    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")

    if document.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le propriétaire peut modifier l'accès général.")

    is_public = bool(payload.get("is_public", False))
    raw_role = payload.get("public_role", "viewer")
    public_role = "editor" if raw_role in ("editor", "edit") else "viewer"

    active_link = next((sl for sl in document.share_links if not sl.is_revoked), None)

    if is_public:
        if active_link:
            active_link.permissions = public_role
            share_token = active_link.token
        else:
            share_token = f"doc_{secrets.token_urlsafe(16)}"
            active_link = ShareLink(
                document_id=document.id,
                creator_id=current_user.id,
                token=share_token,
                permissions=public_role,
                is_revoked=False
            )
            db.add(active_link)
    else:
        # Pass to restricted: revoke all active share links
        for sl in document.share_links:
            sl.is_revoked = True
        share_token = ""

    await db.commit()

    return {
        "is_public": is_public,
        "public_role": public_role,
        "share_token": share_token
    }


@router.post("/{project_id}/share")
async def invite_collaborator(
    project_id: str,
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Inviter un collaborateur par nom d'utilisateur ou email."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")
    if document.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le propriétaire peut inviter des collaborateurs")

    username_or_email = (payload.get("username_or_email") or "").strip()
    raw_role = payload.get("role", "viewer")
    role = "editor" if raw_role in ("editor", "edit") else "viewer"

    if not username_or_email:
        raise HTTPException(status_code=400, detail="Nom d'utilisateur ou email requis")

    from app.services.auth import get_user_by_username, get_user_by_email
    target_user = await get_user_by_username(db, username_or_email)
    if not target_user:
        target_user = await get_user_by_email(db, username_or_email)

    if not target_user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")

    if target_user.id == current_user.id:
        raise HTTPException(status_code=400, detail="Vous êtes déjà propriétaire de ce projet")

    await _upsert_collaborator(db, document.id, target_user.id, role)
    await db.commit()

    await send_collaborator_added_email(
        target_user,
        document.title,
        current_user.username,
        role,
        str(document.id),
    )

    return {
        "success": True,
        "username": target_user.username,
        "role": role,
        "collaborator_id": str(target_user.id)
    }


@router.delete("/{project_id}/share/{target_user_id}")
async def remove_collaborator(
    project_id: str,
    target_user_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency)
):
    """Retirer un collaborateur."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=404, detail="Projet introuvable")
    if document.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le propriétaire peut retirer des collaborateurs")

    target_uuid = _to_uuid(target_user_id)
    target_result = await db.execute(select(User).where(User.id == target_uuid))
    target_user = target_result.scalar_one_or_none()

    from sqlalchemy import delete
    await db.execute(
        delete(DocumentShare).where(
            DocumentShare.document_id == document.id,
            DocumentShare.user_id == target_uuid,
        )
    )
    await db.commit()

    if target_user:
        await send_collaborator_removed_email(target_user, document.title, current_user.username)

    return {"success": True}


@router.post("/{project_id}/request-access")
async def request_project_access(
    project_id: str,
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """Demander l'accès à un document restreint (fonctionne aussi en invité)."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=404, detail="Document introuvable")

    # Déjà autorisé : inutile de créer une demande.
    if await _access_role(db, document, current_user):
        return {"success": True, "message": "Vous avez déjà accès à ce document.", "already_has_access": True}

    requester_name = (payload.get("requester_name") or (current_user.username if current_user else "") or "Utilisateur anonyme").strip()
    requester_email = (payload.get("requester_email") or (current_user.email if current_user else "") or "").strip() or None
    message = (payload.get("message") or "").strip() or None

    # Réutilise une demande en attente identique plutôt que d'en empiler.
    existing_result = await db.execute(
        select(DocumentAccessRequest).where(
            DocumentAccessRequest.document_id == document.id,
            DocumentAccessRequest.status == "pending",
        )
    )
    existing = None
    for req in existing_result.scalars().all():
        same_user = bool(current_user and req.requester_user_id == current_user.id)
        same_email = bool(requester_email and (req.requester_email or "").lower() == requester_email.lower())
        if same_user or same_email:
            existing = req
            break

    if existing:
        existing.requester_name = requester_name
        existing.requester_email = requester_email or existing.requester_email
        existing.message = message or existing.message
        is_new_request = False
    else:
        db.add(DocumentAccessRequest(
            document_id=document.id,
            requester_user_id=current_user.id if current_user else None,
            requester_name=requester_name,
            requester_email=requester_email,
            message=message,
            status="pending",
        ))
        is_new_request = True

    await db.commit()

    if is_new_request:
        owner_result = await db.execute(select(User).where(User.id == document.owner_id))
        owner = owner_result.scalar_one_or_none()
        if owner:
            await send_access_request_email(
                owner,
                document.title,
                requester_name,
                requester_email,
                message,
                str(document.id),
            )
        if current_user and requester_email:
            await send_access_request_ack_email(
                requester_email,
                requester_name,
                document.title,
            )

    return {"success": True, "message": "Demande d'accès envoyée au propriétaire."}


@router.post("/{project_id}/access-requests/{request_id}/respond")
async def respond_project_access_request(
    project_id: str,
    request_id: str,
    payload: Dict[str, Any] = Body(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Accepter ou refuser une demande d'accès (propriétaire uniquement)."""
    doc_uuid = _to_uuid(project_id)
    result = await db.execute(
        select(Document).where(Document.id == doc_uuid, Document.is_deleted == False)
    )
    document = result.scalar_one_or_none()
    if not document:
        raise HTTPException(status_code=404, detail="Document introuvable")
    if document.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le propriétaire peut répondre aux demandes d'accès")

    request_result = await db.execute(
        select(DocumentAccessRequest).where(
            DocumentAccessRequest.id == _to_uuid(request_id),
            DocumentAccessRequest.document_id == document.id,
        )
    )
    access_request = request_result.scalar_one_or_none()
    if not access_request:
        raise HTTPException(status_code=404, detail="Demande d'accès introuvable")

    action = (payload.get("action") or "").lower()
    if action not in ("approve", "reject"):
        raise HTTPException(status_code=400, detail="Action invalide (approve ou reject)")

    if action == "approve":
        role = _normalize_role(payload.get("role", "viewer"))
        target_user: Optional[User] = None
        if access_request.requester_user_id:
            target_result = await db.execute(select(User).where(User.id == access_request.requester_user_id))
            target_user = target_result.scalar_one_or_none()
        if not target_user:
            target_user = await _find_user_by_email(db, access_request.requester_email)
        if target_user:
            await _upsert_collaborator(db, document.id, target_user.id, role)
        access_request.status = "approved"
    else:
        role = None
        target_user = None
        access_request.status = "rejected"

    await db.commit()

    recipient_email = (target_user.email if target_user else None) or access_request.requester_email
    recipient_name = target_user.username if target_user else access_request.requester_name
    if recipient_email:
        await send_access_request_decision_email(
            recipient_email,
            recipient_name,
            document.title,
            action == "approve",
            role,
            str(document.id),
        )

    return {"id": str(access_request.id), "status": access_request.status}
