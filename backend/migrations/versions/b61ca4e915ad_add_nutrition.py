"""Add private nutrition preferences and daily records."""
import sqlalchemy as sa
from alembic import op

revision = "b61ca4e915ad"
down_revision = "aff24b70e441"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "nutrition_preferences",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("data", sa.JSON(), nullable=False),
    )
    op.create_table(
        "nutrition_days",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("day", sa.Date(), primary_key=True),
        sa.Column("version", sa.Integer(), nullable=False),
        sa.Column("data", sa.JSON(), nullable=False),
    )


def downgrade():
    op.drop_table("nutrition_days")
    op.drop_table("nutrition_preferences")
