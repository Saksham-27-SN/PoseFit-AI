"""Store the optional injury and training profile on each account."""

import sqlalchemy as sa
from alembic import op

revision = "c6743a134af0"
down_revision = "594f10c7e3aa"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("training_profile", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("settings", "training_profile")
