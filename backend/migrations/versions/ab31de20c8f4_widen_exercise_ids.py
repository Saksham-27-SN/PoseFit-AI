"""Allow camera coaching exercise IDs on databases with enforced string sizes."""

import sqlalchemy as sa
from alembic import op

revision = "ab31de20c8f4"
down_revision = "8232c0bacfa5"
branch_labels = None
depends_on = None


def upgrade():
    if op.get_context().dialect.name != "sqlite":
        for table in ("settings", "workouts"):
            op.alter_column(table, "exercise", type_=sa.String(32), existing_type=sa.String(16),
                            existing_nullable=False)


def downgrade():
    if op.get_context().dialect.name != "sqlite":
        for table in ("settings", "workouts"):
            op.alter_column(table, "exercise", type_=sa.String(16), existing_type=sa.String(32),
                            existing_nullable=False)
