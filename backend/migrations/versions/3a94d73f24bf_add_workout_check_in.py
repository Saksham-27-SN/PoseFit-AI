"""Store the latest daily workout check-in on each account."""

import sqlalchemy as sa
from alembic import op

revision = "3a94d73f24bf"
down_revision = "2be20e134f11"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("workout_check_in", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("settings", "workout_check_in")
