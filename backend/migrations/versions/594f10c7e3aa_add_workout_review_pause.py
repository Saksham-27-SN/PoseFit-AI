"""Add an optional, account-specific workout pause."""

import sqlalchemy as sa
from alembic import op

revision = "594f10c7e3aa"
down_revision = "3a94d73f24bf"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("pause_for_review", sa.Boolean(), nullable=True))


def downgrade():
    op.drop_column("settings", "pause_for_review")
