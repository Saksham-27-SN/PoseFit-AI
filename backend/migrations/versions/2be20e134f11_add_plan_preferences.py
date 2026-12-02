"""Store exercise exclusions and equipment preferences for each account."""

import sqlalchemy as sa
from alembic import op

revision = "2be20e134f11"
down_revision = "ab31de20c8f4"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("plan_equipment", sa.String(20), nullable=True))
    op.add_column("settings", sa.Column("avoid_exercises", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("settings", "avoid_exercises")
    op.drop_column("settings", "plan_equipment")
