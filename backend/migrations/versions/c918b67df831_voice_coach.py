"""Store optional voice coaching preferences."""
import sqlalchemy as sa
from alembic import op

revision = "c918b67df831"
down_revision = "b61ca4e915ad"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("settings", sa.Column("voice_coach", sa.JSON(), nullable=True))


def downgrade():
    op.drop_column("settings", "voice_coach")
