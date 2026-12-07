"""Versioning for ScoutRaider documents.

Two complementary formats are stored for every version:

* ``state`` — a JSON snapshot that any MCP/AI client can read and diff.
* ``yjs_update`` — an opaque, base64-encoded Yjs update that browser clients
  can replay to reconstruct the exact CRDT state.

The backend deliberately does not need a Yjs runtime to *store* versions: the
append-only updates are merged by Yjs clients, while JSON snapshots power
search, previews and human-readable diffs. If ``pycrdt``/``y_py`` is installed
the service also exposes a merged update.
"""
from __future__ import annotations

import base64
import hashlib
import json
import uuid
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.document import Document
from app.models.integration import DocumentVersion


def _utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def canonical_json(value: Any) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str)


def content_hash(value: Any) -> str:
    if isinstance(value, (bytes, bytearray)):
        return hashlib.sha256(bytes(value)).hexdigest()
    return hashlib.sha256(canonical_json(value).encode("utf-8")).hexdigest()


def _decode_base64(value: str) -> bytes:
    try:
        return base64.b64decode(value, validate=True)
    except Exception as exc:
        raise ValueError("yjs_update doit être un base64 valide.") from exc


async def record_version(
    db: AsyncSession,
    document: Document,
    state: Optional[dict],
    *,
    created_by: Optional[uuid.UUID] = None,
    kind: str = "autosave",
    label: Optional[str] = None,
    yjs_update: Optional[str] = None,
    state_vector: Optional[str] = None,
    meta: Optional[dict] = None,
    dedupe: bool = True,
    commit: bool = False,
) -> Optional[DocumentVersion]:
    """Append a document version. Returns ``None`` when deduped."""
    if state is None and not yjs_update:
        return None

    digest = content_hash(yjs_update.strip() if yjs_update else state)
    if dedupe and not yjs_update:
        latest_result = await db.execute(
            select(DocumentVersion)
            .where(DocumentVersion.document_id == document.id)
            .order_by(DocumentVersion.version.desc())
            .limit(1)
        )
        latest = latest_result.scalar_one_or_none()
        if latest and latest.content_hash == digest and latest.kind != "manual":
            return None

    max_result = await db.execute(
        select(func.max(DocumentVersion.version)).where(DocumentVersion.document_id == document.id)
    )
    next_version = int(max_result.scalar() or 0) + 1

    version = DocumentVersion(
        document_id=document.id,
        version=next_version,
        kind=(kind or "autosave")[:32],
        label=(label or None),
        state=state,
        yjs_update=yjs_update.strip() if yjs_update else None,
        state_vector=state_vector,
        content_hash=digest,
        created_by=created_by,
        meta=meta or {},
    )
    db.add(version)
    await db.flush()
    if commit:
        await db.commit()
        await db.refresh(version)
    return version


async def list_versions(
    db: AsyncSession,
    document_id: uuid.UUID,
    limit: int = 50,
    include_updates: bool = False,
) -> list[dict]:
    result = await db.execute(
        select(DocumentVersion)
        .where(DocumentVersion.document_id == document_id)
        .order_by(DocumentVersion.version.desc())
        .limit(max(1, min(int(limit), 500)))
    )
    versions = list(result.scalars().all())
    payload = []
    for version in versions:
        item = {
            "id": str(version.id),
            "version": version.version,
            "kind": version.kind,
            "label": version.label,
            "content_hash": version.content_hash,
            "has_state": version.state is not None,
            "has_yjs_update": bool(version.yjs_update),
            "created_by": str(version.created_by) if version.created_by else None,
            "created_at": version.created_at.isoformat() if version.created_at else None,
            "meta": version.meta or {},
        }
        if include_updates:
            item["yjs_update"] = version.yjs_update
            item["state_vector"] = version.state_vector
        payload.append(item)
    return payload


async def get_version(
    db: AsyncSession,
    document_id: uuid.UUID,
    version_number: int,
    include_state: bool = True,
) -> Optional[DocumentVersion]:
    result = await db.execute(
        select(DocumentVersion).where(
            DocumentVersion.document_id == document_id,
            DocumentVersion.version == version_number,
        )
    )
    version = result.scalar_one_or_none()
    if version and not include_state:
        version.state = None
    return version


async def restore_version(
    db: AsyncSession,
    document: Document,
    version_number: int,
    created_by: Optional[uuid.UUID] = None,
    label: Optional[str] = None,
) -> DocumentVersion:
    source = await get_version(db, document.id, version_number)
    if not source or source.state is None:
        raise ValueError(f"Version {version_number} introuvable ou sans instantané JSON.")
    document.json_data = source.state
    document.version = int(document.version or 0) + 1
    document.updated_at = _utc_now()
    restored = await record_version(
        db,
        document,
        source.state,
        created_by=created_by,
        kind="restore",
        label=label or f"Restauration de la version {version_number}",
        meta={"restored_from": version_number},
        dedupe=False,
    )
    await db.commit()
    return restored


# ─── Human-readable diff ─────────────────────────────────────────────────────

def diff_states(
    before: Any,
    after: Any,
    path: str = "",
    max_depth: int = 6,
    max_changes: int = 500,
    _changes: Optional[list[dict]] = None,
    _depth: int = 0,
) -> list[dict]:
    changes = _changes if _changes is not None else []
    if len(changes) >= max_changes:
        return changes

    if type(before) is not type(after):
        changes.append({"path": path or "$", "type": "type_changed", "before": before, "after": after})
        return changes

    if isinstance(before, dict):
        for key in sorted(set(before.keys()) | set(after.keys())):
            child = f"{path}.{key}" if path else key
            if key not in before:
                changes.append({"path": child, "type": "added", "after": after[key]})
            elif key not in after:
                changes.append({"path": child, "type": "removed", "before": before[key]})
            elif _depth < max_depth:
                diff_states(before[key], after[key], child, max_depth, max_changes, changes, _depth + 1)
            elif before[key] != after[key]:
                changes.append({"path": child, "type": "changed", "before": before[key], "after": after[key]})
            if len(changes) >= max_changes:
                break
    elif isinstance(before, list):
        if _depth >= max_depth:
            if before != after:
                changes.append({"path": path or "$", "type": "changed", "before": before, "after": after})
            return changes
        for index in range(max(len(before), len(after))):
            child = f"{path}[{index}]"
            if index >= len(before):
                changes.append({"path": child, "type": "added", "after": after[index]})
            elif index >= len(after):
                changes.append({"path": child, "type": "removed", "before": before[index]})
            else:
                diff_states(before[index], after[index], child, max_depth, max_changes, changes, _depth + 1)
            if len(changes) >= max_changes:
                break
    else:
        if before != after:
            changes.append({"path": path or "$", "type": "changed", "before": before, "after": after})
    return changes


async def diff_versions(
    db: AsyncSession,
    document_id: uuid.UUID,
    from_version: int,
    to_version: int,
) -> dict:
    before = await get_version(db, document_id, from_version)
    after = await get_version(db, document_id, to_version)
    if not before or not after:
        raise ValueError("Version source ou destination introuvable.")
    if before.state is None or after.state is None:
        raise ValueError("Les deux versions doivent contenir un instantané JSON.")
    changes = diff_states(before.state, after.state)
    return {
        "document_id": str(document_id),
        "from": from_version,
        "to": to_version,
        "changes_count": len(changes),
        "truncated": len(changes) >= 500,
        "changes": changes,
    }


# ─── Yjs update log ─────────────────────────────────────────────────────────

async def append_yjs_update(
    db: AsyncSession,
    document: Document,
    yjs_update: str,
    *,
    state: Optional[dict] = None,
    state_vector: Optional[str] = None,
    created_by: Optional[uuid.UUID] = None,
    label: Optional[str] = None,
) -> DocumentVersion:
    raw = _decode_base64(yjs_update)
    if len(raw) == 0:
        raise ValueError("L'update Yjs est vide.")
    if len(raw) > 10 * 1024 * 1024:
        raise ValueError("Update Yjs trop volumineux (max 10 MB).")
    return await record_version(
        db,
        document,
        state,
        created_by=created_by,
        kind="yjs_update",
        label=label or "Update Yjs",
        yjs_update=yjs_update,
        state_vector=state_vector,
        meta={"bytes": len(raw)},
        dedupe=False,
        commit=True,
    )


async def list_yjs_updates(
    db: AsyncSession,
    document_id: uuid.UUID,
    limit: int = 200,
) -> dict:
    result = await db.execute(
        select(DocumentVersion)
        .where(
            DocumentVersion.document_id == document_id,
            DocumentVersion.yjs_update.isnot(None),
        )
        .order_by(DocumentVersion.version.asc())
        .limit(max(1, min(int(limit), 2000)))
    )
    updates = list(result.scalars().all())
    return {
        "document_id": str(document_id),
        "count": len(updates),
        "updates": [
            {
                "version": update.version,
                "yjs_update": update.yjs_update,
                "state_vector": update.state_vector,
                "created_at": update.created_at.isoformat() if update.created_at else None,
                "bytes": (update.meta or {}).get("bytes"),
            }
            for update in updates
        ],
        "note": "Concaténer/rejouer ces updates avec Yjs reproduit la version courante.",
    }
