"""Add password reset fields to users

Revision ID: 003_password_reset
Revises: 002_email_verification
Create Date: 2026-12-04
"""
from alembic import op
import sqlalchemy as sa

revision = '003_password_reset'
down_revision = '002_email_verification'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('password_reset_token_hash', sa.String(64), nullable=True))
    op.add_column('users', sa.Column('password_reset_expires', sa.DateTime(), nullable=True))
    op.create_index('ix_users_password_reset_token_hash', 'users', ['password_reset_token_hash'])


def downgrade() -> None:
    op.drop_index('ix_users_password_reset_token_hash', table_name='users')
    op.drop_column('users', 'password_reset_expires')
    op.drop_column('users', 'password_reset_token_hash')
