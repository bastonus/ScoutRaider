"""Add API keys, Yjs document versions and temporary artifacts

Revision ID: 004_mcp_integration
Revises: 003_password_reset
Create Date: 2026-12-07
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB

revision = '004_mcp_integration'
down_revision = '003_password_reset'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        'api_keys',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('user_id', UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('name', sa.String(100), nullable=False, server_default='Clé MCP'),
        sa.Column('prefix', sa.String(24), nullable=False, index=True),
        sa.Column('key_hash', sa.String(64), unique=True, nullable=False, index=True),
        sa.Column('scopes', sa.String(512), nullable=False, server_default='read,write,export,ai,connectors'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('is_guest', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('expires_at', sa.DateTime(), nullable=True, index=True),
        sa.Column('last_used_at', sa.DateTime(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    )
    op.create_index('ix_api_keys_user_active', 'api_keys', ['user_id', 'is_active'])

    op.create_table(
        'document_versions',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('document_id', UUID(as_uuid=True), sa.ForeignKey('documents.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('version', sa.Integer(), nullable=False),
        sa.Column('kind', sa.String(32), nullable=False, server_default='autosave'),
        sa.Column('label', sa.String(255), nullable=True),
        sa.Column('state', JSONB, nullable=True),
        sa.Column('yjs_update', sa.Text(), nullable=True),
        sa.Column('state_vector', sa.Text(), nullable=True),
        sa.Column('content_hash', sa.String(64), nullable=False, index=True),
        sa.Column('created_by', UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='SET NULL'), nullable=True),
        sa.Column('meta', JSONB, nullable=False, server_default='{}'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False, index=True),
        sa.UniqueConstraint('document_id', 'version', name='uq_document_versions_doc_version'),
    )
    op.create_index('ix_document_versions_doc_created', 'document_versions', ['document_id', 'created_at'])

    op.create_table(
        'temp_artifacts',
        sa.Column('id', UUID(as_uuid=True), primary_key=True, server_default=sa.text('gen_random_uuid()')),
        sa.Column('owner_id', UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=True, index=True),
        sa.Column('kind', sa.String(32), nullable=False, server_default='file'),
        sa.Column('filename', sa.String(255), nullable=False),
        sa.Column('mime_type', sa.String(160), nullable=False, server_default='application/octet-stream'),
        sa.Column('size_bytes', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('storage_path', sa.String(1024), nullable=False),
        sa.Column('content_hash', sa.String(64), nullable=False, index=True),
        sa.Column('meta', JSONB, nullable=False, server_default='{}'),
        sa.Column('access_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('expires_at', sa.DateTime(), nullable=True, index=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False, index=True),
    )
    op.create_index('ix_temp_artifacts_owner_created', 'temp_artifacts', ['owner_id', 'created_at'])


def downgrade() -> None:
    op.drop_index('ix_temp_artifacts_owner_created', table_name='temp_artifacts')
    op.drop_table('temp_artifacts')
    op.drop_index('ix_document_versions_doc_created', table_name='document_versions')
    op.drop_table('document_versions')
    op.drop_index('ix_api_keys_user_active', table_name='api_keys')
    op.drop_table('api_keys')
