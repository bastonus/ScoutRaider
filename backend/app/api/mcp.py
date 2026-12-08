"""
Model Context Protocol (MCP) HTTP transport for ScoutRaider.

Supports the MCP Streamable HTTP pattern:
* ``POST /api/mcp`` — JSON-RPC requests, JSON or single-event SSE response.
* ``GET  /api/mcp`` — discovery JSON, or an SSE hello when requested.
* ``DELETE /api/mcp`` — stateless session termination.
* ``POST /api/mcp/session`` — temporary guest workspace (no account/key).
* ``GET  /api/mcp/info`` — ready-to-paste client configuration.

Authentication accepts:
* ``Authorization: Bearer <JWT>`` (browser account session)
* ``Authorization: Bearer sr_live_…`` / ``sr_guest_…`` (API key)
* ``X-API-Key: sr_…`` (portable header)
"""
from __future__ import annotations

import asyncio
import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional
from urllib.parse import quote

from fastapi import APIRouter, Body, Depends, HTTPException, Request
from fastapi.responses import JSONResponse, Response, StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ai.service import ai_service
from app.api.auth import _extract_bearer_token, get_current_user_dependency
from app.config import settings
from app.database import get_db
from app.mcp.server import (
    MCP_VERSION,
    PROMPTS_SCHEMA,
    RESOURCES_SCHEMA,
    SERVER_NAME,
    SERVER_VERSION,
    TOOLS_SCHEMA,
    MCPContext,
    ScoutRaiderMCPServer,
)
from app.models.integration import ApiKey
from app.models.user import User
from app.modules.registry import module_registry
from app.modules.catalog import module_catalog
from app.services.api_keys import (
    create_api_key,
    create_guest_session,
    get_api_key_for_user,
    is_guest_user,
    resolve_api_key,
    serialize_api_key,
)
from app.services.artifacts import artifact_service
from app.services.auth import decode_token, get_user_by_id

router = APIRouter(prefix="/mcp", tags=["Model Context Protocol (MCP)"])

mcp_server_instance = ScoutRaiderMCPServer(
    module_registry=module_registry,
    ai_service=ai_service,
)


async def build_mcp_context(request: Request, db: AsyncSession) -> MCPContext:
    """Resolve JWT or API key into an MCP request identity."""
    token = _extract_bearer_token(
        request.headers.get("authorization"),
        request.headers.get("x-api-key"),
    )
    # Custom connectors (Claude, Cursor, etc.) only expose a single Server URL
    # field. Support a short-lived token embedded in the URL query string.
    if not token:
        token = (
            request.query_params.get("token")
            or request.query_params.get("api_key")
            or request.query_params.get("access_token")
        )
    if not token:
        return MCPContext(
            db=db,
            auth_type="anonymous",
            request_id=request.headers.get("mcp-session-id"),
        )

    if token.startswith(("sr_live_", "sr_guest_", "sr_")):
        key = await get_api_key_for_user(db, token)
        user = await resolve_api_key(db, token) if key else None
        if not key or not user:
            return MCPContext(db=db, auth_type="invalid", request_id=request.headers.get("mcp-session-id"))
        return MCPContext(
            db=db,
            user=user,
            scopes=set(key.scope_list),
            is_guest=bool(key.is_guest or is_guest_user(user)),
            api_key_id=str(key.id),
            auth_type="api_key",
            request_id=request.headers.get("mcp-session-id"),
        )

    payload = decode_token(token)
    user = await get_user_by_id(db, payload.sub) if payload and payload.type == "access" else None
    if not user or not user.is_active:
        return MCPContext(db=db, auth_type="invalid", request_id=request.headers.get("mcp-session-id"))
    return MCPContext(
        db=db,
        user=user,
        scopes={"*"},
        is_guest=is_guest_user(user),
        auth_type="jwt",
        request_id=request.headers.get("mcp-session-id"),
    )


def _jsonrpc_error(message: str, code: int = -32700) -> dict:
    return {"jsonrpc": "2.0", "id": None, "error": {"code": code, "message": message}}


async def _process_payload(payload: Any, context: MCPContext) -> Any:
    if isinstance(payload, list):
        responses = []
        for item in payload:
            result = await mcp_server_instance.handle_request_async(item, context)
            if result is not None:
                responses.append(result)
        return responses
    return await mcp_server_instance.handle_request_async(payload, context)


def _sse_event(payload: Any, event: str = "message") -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.post("")
async def handle_mcp_request(
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """JSON-RPC 2.0 / MCP Streamable HTTP endpoint."""
    try:
        body = await request.json()
    except Exception as exc:
        return JSONResponse(
            _jsonrpc_error(f"Payload JSON invalide: {exc}"),
            status_code=400,
            headers={"Content-Type": "application/json"},
        )
    if not isinstance(body, (dict, list)):
        return JSONResponse(_jsonrpc_error("Objet JSON-RPC attendu."), status_code=400)

    context = await build_mcp_context(request, db)
    context.base_url = _request_public_base(request)
    result = await _process_payload(body, context)

    session_id = request.headers.get("mcp-session-id") or f"mcp_{uuid.uuid4().hex}"
    headers = {
        "Mcp-Session-Id": session_id,
        "MCP-Protocol-Version": MCP_VERSION,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
    }
    accept = request.headers.get("accept", "")
    if "text/event-stream" in accept.lower():
        async def stream():
            if result is None:
                yield ": notification accepted\n\n"
            elif isinstance(result, list):
                for item in result:
                    yield _sse_event(item)
            else:
                yield _sse_event(result)
        return StreamingResponse(
            stream(),
            media_type="text/event-stream",
            headers={**headers, "X-Accel-Buffering": "no"},
        )

    if result is None:
        return Response(status_code=202, headers=headers)
    return JSONResponse(result, headers=headers)


@router.get("")
async def mcp_get(request: Request):
    """Discovery or SSE-ready probe (stateless server, POST is the transport)."""
    accept = request.headers.get("accept", "")
    if "text/event-stream" in accept.lower():
        async def stream():
            # Streamable HTTP server-initiated channel: keep the connection
            # alive with comments. The app does not push unsolicited tools, but
            # clients may rely on the channel for transport health.
            yield ": scoutraider mcp ready\n\n"
            try:
                while True:
                    await asyncio.sleep(25)
                    yield ": ping\n\n"
            except asyncio.CancelledError:
                return
        return StreamingResponse(
            stream(), media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )
    return {
        "server": SERVER_NAME,
        "version": SERVER_VERSION,
        "mcp_version": MCP_VERSION,
        "transport": "streamable-http",
        "endpoint": f"{settings.API_PREFIX}/mcp",
        "authentication": ["Authorization: Bearer <jwt|sr_live_…|sr_guest_…>", "X-API-Key: sr_…"],
        "guest_endpoint": f"{settings.API_PREFIX}/mcp/session",
        "tools_count": len(TOOLS_SCHEMA),
        "resources_count": len(RESOURCES_SCHEMA),
        "prompts_count": len(PROMPTS_SCHEMA),
    }


@router.delete("")
async def mcp_delete():
    """Stateless transport: acknowledge session termination."""
    return Response(status_code=200, headers={"Cache-Control": "no-store"})


@router.post("/session")
async def create_mcp_guest_session(
    payload: Optional[dict] = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Create a temporary guest workspace without an account or API key."""
    try:
        user, key, raw, expires_at = await create_guest_session(
            db,
            ttl_hours=(payload or {}).get("ttl_hours"),
            label=(payload or {}).get("label"),
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

    base = str(_public_base())
    return {
        "access_token": raw,
        "token": raw,
        "api_key": raw,
        "token_type": "bearer",
        "guest": True,
        "user": {"id": str(user.id), "username": user.username, "email": user.email},
        "scopes": key.scope_list,
        "expires_at": expires_at.isoformat(),
        "mcp_endpoint": f"{base}{settings.API_PREFIX}/mcp",
        "http": {
            "method": "POST",
            "url": f"{base}{settings.API_PREFIX}/mcp",
            "headers": {
                "Authorization": f"Bearer {raw}",
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream",
            },
        },
        "warning": "Session temporaire : exportez vos documents avant expiration.",
    }


def _public_base() -> str:
    return settings.FRONTEND_URL.rstrip("/")


def _request_public_base(request: Request) -> str:
    proto = request.headers.get("x-forwarded-proto") or request.url.scheme
    host = request.headers.get("x-forwarded-host") or request.headers.get("host") or request.url.netloc
    if (
        proto == "http"
        and host
        and not host.startswith(("localhost", "127.0.0.1"))
        and settings.FRONTEND_URL.startswith("https://")
    ):
        proto = "https"
    return f"{proto}://{host}".rstrip("/")


@router.post("/connect-link")
async def create_mcp_connect_link(
    request: Request,
    payload: Optional[dict] = Body(default=None),
    db: AsyncSession = Depends(get_db),
):
    """Create a short-lived, paste-ready Server URL for Claude/Cursor.

    Claude's "Add custom connector" dialog only accepts a Server URL, so the
    temporary token is embedded in the query string. The link can be revoked
    by revoking the generated key, and expires automatically.
    """
    context = await build_mcp_context(request, db)
    if context.user and not context.has_scope("write"):
        raise HTTPException(status_code=403, detail="Scope 'write' requis pour créer un lien de connexion.")
    try:
        ttl_hours = int((payload or {}).get("ttl_hours") or 24)
    except (TypeError, ValueError):
        ttl_hours = 24
    ttl_hours = max(1, min(ttl_hours, 168))

    if context.user:
        key, raw = await create_api_key(
            db,
            context.user,
            name="Connexion Claude / MCP",
            scopes=["read", "write", "export", "ai", "connectors"],
            expires_in_days=None,
            is_guest=bool(context.is_guest),
            commit=False,
        )
        key.expires_at = datetime.now(timezone.utc).replace(tzinfo=None) + timedelta(hours=ttl_hours)
        await db.commit()
        await db.refresh(key)
        expires_at = key.expires_at
    else:
        guest_user, key, raw, expires_at = await create_guest_session(
            db,
            ttl_hours=ttl_hours,
            label="Connexion Claude / MCP",
        )

    base = _request_public_base(request)
    endpoint = f"{base}{settings.API_PREFIX}/mcp"
    server_url = f"{endpoint}?token={quote(raw, safe='')}"
    brief_url = f"{endpoint}/brief?token={quote(raw, safe='')}"
    status_url = f"{base}{settings.API_PREFIX}/mcp/connection-status?key_id={key.id}"

    return {
        "server_url": server_url,
        "brief_url": brief_url,
        "read_url": brief_url,
        "endpoint": endpoint,
        "token": raw,
        "key": serialize_api_key(key),
        "key_id": str(key.id),
        "expires_at": expires_at.isoformat() if expires_at else None,
        "connection_status_url": status_url,
        "claude": {
            "title": "Ajouter ce serveur dans Claude",
            "steps": [
                "Claude → Settings → Connectors → Add custom connector",
                "Collez l'URL du serveur ci-dessus dans le champ « Server URL »",
                "Cliquez sur Continue, puis revenez ici : l'état de connexion se met à jour après le premier appel.",
            ],
            "server_url_field": server_url,
        },
        "any_ai": {
            "json": brief_url,
            "direct": server_url,
            "hint": "Collez l'URL JSON dans n'importe quelle IA pour qu'elle lise la configuration, la liste des outils et vos documents. Utilisez l'URL directe comme Server URL MCP.",
        },
        "warning": "Ce lien contient un jeton temporaire. Ne le partagez pas et révoquez la clé après usage.",
    }


@router.get("/brief")
async def mcp_brief(request: Request, db: AsyncSession = Depends(get_db)):
    """AI-readable JSON brief (configuration, tools, documents) via a direct link.

    This is intentionally usable from any chat/model that can read a URL: it
    returns a compact JSON document, not an SSE stream.
    """
    context = await build_mcp_context(request, db)
    documents = []
    identity = {
        "authenticated": bool(context.user),
        "guest": bool(context.is_guest),
        "auth_type": context.auth_type,
        "username": getattr(context.user, "username", None),
        "scopes": sorted(context.scopes),
    }
    if context.user:
        result = await mcp_server_instance._tool_list_projects({"limit": 200}, context)
        structured = result.get("structuredContent") or {}
        documents = structured.get("projects", [])

    tool_groups: dict[str, list[str]] = {}
    for tool in TOOLS_SCHEMA:
        name = tool["name"]
        family = (
            "documents" if any(token in name for token in ("project", "document", "block", "segment"))
            else "itinerary" if any(token in name for token in ("itinerary", "stage", "poi", "theme"))
            else "text" if "text" in name
            else "yjs" if "yjs" in name or "version" in name
            else "files" if any(token in name for token in ("artifact", "extract", "export", "asset"))
            else "ai" if name.startswith("scout_ai") or "safety" in name
            else "account" if "api_key" in name or "guest" in name or name == "scout_whoami"
            else "hub" if "hub" in name
            else "other"
        )
        tool_groups.setdefault(family, []).append(name)

    return {
        "server": {"name": SERVER_NAME, "version": SERVER_VERSION, "mcp_version": MCP_VERSION},
        "icon_url": f"{_request_public_base(request)}{settings.API_PREFIX}/mcp/icon.svg",
        "identity": identity,
        "documents": documents,
        "documents_count": len(documents),
        "catalog": {
            "modules": len(module_catalog.list()),
            "with_settings": sum(1 for module in module_catalog.list() if module.get("settings")),
            "hint": "scout_hub_query_catalog(query='…') cherche dans les 400+ modules. scout_get_module_settings donne les paramètres exacts.",
        },
        "tools": {
            "count": len(TOOLS_SCHEMA),
            "families": tool_groups,
            "names": [tool["name"] for tool in TOOLS_SCHEMA],
        },
        "instructions": {
            "goal": "Gérer les itinéraires, textes, codes et le rendu final du compte de l'utilisateur.",
            "workflow": [
                "scout_list_projects pour lister les documents du compte et les documents partagés.",
                "scout_get_project pour lire un document (include_blocks=true, include_versions=true).",
                "scout_create_project_version avant une modification importante.",
                "scout_patch_project, scout_update_block, scout_upsert_carnet_step ou scout_edit_segment_text pour modifier.",
                "scout_review_text et scout_review_itinerary avant validation.",
                "scout_set_segment_output puis scout_render_segment : couleur adaptative et fond transparent par défaut.",
                "scout_export_project pour produire PDF/HTML/.srproj/JSON/Markdown.",
            ],
            "guardrails": [
                "Toujours lister les documents du compte avant d'annoncer un résultat.",
                "Ne jamais supprimer un document, un bloc ou une étape sans confirmation explicite.",
                "Ne pas publier de module ni modifier les partages sans demande explicite.",
                "Ne jamais afficher la clé API dans une réponse.",
                "Préférer les versions et les modifications ciblées aux remplacements complets.",
            ],
        },
        "direct_links": {
            "mcp_server_url": f"{_request_public_base(request)}{settings.API_PREFIX}/mcp",
            "json_read_url": str(request.url),
        },
    }


@router.get("/connection-status")
async def mcp_connection_status(key_id: str, db: AsyncSession = Depends(get_db)):
    """Check whether Claude/another client has actually used a connector link."""
    try:
        key_uuid = uuid.UUID(key_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="key_id invalide.")
    key = (
        await db.execute(select(ApiKey).where(ApiKey.id == key_uuid))
    ).scalar_one_or_none()
    if not key:
        raise HTTPException(status_code=404, detail="Clé de connexion introuvable.")
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    expired = bool(key.expires_at and key.expires_at < now) or not key.is_active
    return {
        "key_id": str(key.id),
        "connected": key.last_used_at is not None,
        "last_used_at": key.last_used_at.isoformat() if key.last_used_at else None,
        "expires_at": key.expires_at.isoformat() if key.expires_at else None,
        "expired": expired,
        "is_guest": key.is_guest,
        "status": "expired" if expired else ("connected" if key.last_used_at else "waiting"),
    }


@router.get("/info")
async def mcp_info(request: Request):
    """Connection information and copy-pastable MCP client snippets."""
    base = _request_public_base(request)
    endpoint = f"{base}{settings.API_PREFIX}/mcp"
    return {
        "server": SERVER_NAME,
        "version": SERVER_VERSION,
        "mcp_version": MCP_VERSION,
        "icon_url": f"{_request_public_base(request)}{settings.API_PREFIX}/mcp/icon.svg",
        "endpoint": endpoint,
        "authentication": {
            "account_jwt": "Authorization: Bearer <access_token>",
            "api_key": "Authorization: Bearer sr_live_… (ou X-API-Key: sr_live_…)",
            "temporary_guest": f"POST {base}{settings.API_PREFIX}/mcp/session → utilisez access_token",
            "anonymous_discovery": "initialize / tools/list fonctionnent sans clé ; les actions exigent une identité.",
        },
        "clients": {
            "claude_desktop": {
                "mcpServers": {
                    "scoutraider": {
                        "type": "http",
                        "url": endpoint,
                        "headers": {"Authorization": "Bearer sr_live_VOTRE_CLE"},
                    }
                }
            },
            "cursor": {
                "mcpServers": {
                    "scoutraider": {
                        "url": endpoint,
                        "headers": {"Authorization": "Bearer sr_live_VOTRE_CLE"},
                    }
                }
            },
            "stdio": {
                "command": "python",
                "args": ["-m", "app.mcp.server"],
                "note": "Depuis le dossier backend (transport stdio, sans base de données).",
            },
        },
        "capabilities": {
            "tools": len(TOOLS_SCHEMA),
            "resources": len(RESOURCES_SCHEMA),
            "prompts": len(PROMPTS_SCHEMA),
        },
        "catalog": {
            "modules": len(module_catalog.list()),
            "with_settings": sum(1 for module in module_catalog.list() if module.get("settings")),
        },
        "limits": {
            "artifact_max_mb": settings.ARTIFACT_MAX_SIZE_MB,
            "artifact_ttl_hours": settings.ARTIFACT_TTL_HOURS,
            "guest_ttl_hours": settings.MCP_GUEST_TTL_HOURS,
        },
    }


@router.get("/schema")
async def get_mcp_capabilities():
    """Summary of tools, resources and prompts exposed by the server."""
    from app.mcp.server import RESOURCE_TEMPLATES_SCHEMA
    return {
        "mcp_version": MCP_VERSION,
        "server": {"name": SERVER_NAME, "version": SERVER_VERSION},
        "tools_count": len(TOOLS_SCHEMA),
        "tools": TOOLS_SCHEMA,
        "resources_count": len(RESOURCES_SCHEMA),
        "resources": RESOURCES_SCHEMA,
        "resource_templates": RESOURCE_TEMPLATES_SCHEMA,
        "prompts_count": len(PROMPTS_SCHEMA),
        "prompts": PROMPTS_SCHEMA,
    }


@router.get("/icon.svg")
async def mcp_icon():
    """Declared ScoutRaider icon for MCP clients / connector directories."""
    icon_path = Path(__file__).resolve().parents[3] / "public" / "favicon.svg"
    try:
        content = icon_path.read_bytes()
    except OSError:
        content = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            '<circle cx="32" cy="32" r="30" fill="#abf1ba"/>'
            '<path d="M32 12l5 15 15 5-15 5-5 15-5-15-15-5 15-5z" fill="#0f172a"/>'
            '</svg>'
        ).encode("utf-8")
    return Response(
        content=content,
        media_type="image/svg+xml",
        headers={
            "Cache-Control": "public, max-age=86400",
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("/artifacts/{artifact_id}")
async def download_mcp_artifact(
    artifact_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user_dependency),
):
    """Download an artifact produced by an MCP tool."""
    try:
        artifact_uuid = uuid.UUID(artifact_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Identifiant d'artefact invalide.")
    try:
        artifact, content = await artifact_service.read_bytes(db, artifact_uuid, current_user.id)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    return Response(
        content=content,
        media_type=artifact.mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{artifact.filename}"',
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, no-store",
        },
    )
