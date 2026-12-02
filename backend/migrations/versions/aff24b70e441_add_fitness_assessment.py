"""Add an optional fitness assessment to the account."""

import sqlalchemy as sa
from alembic import op

revision = "aff24b70e441"
down_revision = "c6743a134af0"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("fitness_assessment", sa.JSON(), nullable=True))
    settings = sa.table("settings", sa.column("fitness_assessment", sa.JSON()))
    op.execute(settings.update().values(fitness_assessment={"skipped": True}))


def downgrade():
    op.drop_column("settings", "fitness_assessment")
