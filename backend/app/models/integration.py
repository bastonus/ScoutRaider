# app/models/integration.py — API keys, Yjs versions and temporary artifacts.
from sqlalchemy import (
    String, Text, Integer, DateTime, ForeignKey, Index, Boolean, UniqueConstraint
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID
from datetime import datetime, timezone
import uuid

from app.database import Base
from app.models.document import JSONDict


def utc_now() -> datetime:
    """Return current UTC time as timezone-naive datetime for database storage."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


class ApiKey(Base):
    """Clé API personnelle (compte) ou éphémère (session invitée MCP)."""

    __tablename__ = "api_keys"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(100), nullable=False, default="Clé MCP")
    # Préfixe public (sr_live_abcd…) : permet d'identifier une clé sans la révéler.
    prefix: Mapped[str] = mapped_column(String(24), nullable=False, index=True)
    key_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    # Liste séparée par des virgules : read,write,export,ai,connectors,keys,admin,*
    scopes: Mapped[str] = mapped_column(String(512), nullable=False, default="read,write,export,ai,connectors")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_guest: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False)

    user: Mapped["User"] = relationship("User", lazy="selectin")

    __table_args__ = (
        Index("ix_api_keys_user_active", "user_id", "is_active"),
    )

    @property
    def scope_list(self) -> list[str]:
        return [s.strip() for s in (self.scopes or "").split(",") if s.strip()]

    def has_scope(self, scope: str) -> bool:
        scopes = self.scope_list
        return "*" in scopes or scope in scopes

    def __repr__(self) -> str:
        return f"<ApiKey(prefix={self.prefix}, guest={self.is_guest}, active={self.is_active})>"


class DocumentVersion(Base):
    """Version d'un document : instantané JSON + éventuel update Yjs (base64)."""

    __tablename__ = "document_versions"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    document_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False, index=True
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    # autosave | manual | mcp | restore | yjs_update | import
    kind: Mapped[str] = mapped_column(String(32), nullable=False, default="autosave")
    label: Mapped[str | None] = mapped_column(String(255), nullable=True)
    state: Mapped[dict | None] = mapped_column(JSONDict, nullable=True)
    # Update Yjs binaire encodé base64 (peut être rejoué par un client Yjs).
    yjs_update: Mapped[str | None] = mapped_column(Text, nullable=True)
    state_vector: Mapped[str | None] = mapped_column(Text, nullable=True)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    meta: Mapped[dict] = mapped_column(JSONDict, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False, index=True)

    __table_args__ = (
        UniqueConstraint("document_id", "version", name="uq_document_versions_doc_version"),
        Index("ix_document_versions_doc_created", "document_id", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<DocumentVersion(doc={self.document_id}, v={self.version}, kind={self.kind})>"


class TempArtifact(Base):
    """Fichier temporaire produit par une session MCP (upload, extraction, export)."""

    __tablename__ = "temp_artifacts"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    owner_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"),
        nullable=True, index=True
    )
    kind: Mapped[str] = mapped_column(String(32), nullable=False, default="file")
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(160), nullable=False, default="application/octet-stream")
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    storage_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    meta: Mapped[dict] = mapped_column(JSONDict, nullable=False, default=dict)
    access_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utc_now, nullable=False, index=True)

    __table_args__ = (
        Index("ix_temp_artifacts_owner_created", "owner_id", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<TempArtifact(id={self.id}, kind={self.kind}, filename={self.filename})>"
