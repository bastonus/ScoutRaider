"""Add email verification fields to users

Revision ID: 002_email_verification
Revises: 001_initial
Create Date: 2026-12-03
"""
from alembic import op
import sqlalchemy as sa

revision = '002_email_verification'
down_revision = '001_initial'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('email_verified', sa.Boolean(), server_default=sa.false(), nullable=False))
    op.add_column('users', sa.Column('verification_token_hash', sa.String(64), nullable=True))
    op.add_column('users', sa.Column('verification_expires', sa.DateTime(), nullable=True))
    op.create_index('ix_users_verification_token_hash', 'users', ['verification_token_hash'])


def downgrade() -> None:
    op.drop_index('ix_users_verification_token_hash', table_name='users')
    op.drop_column('users', 'verification_expires')
    op.drop_column('users', 'verification_token_hash')
    op.drop_column('users', 'email_verified')
