"""People, who added and changed each record, the app's own state, and row level security on Postgres."""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

RECORD_TABLES = ["organizations", "contacts", "deals", "activities"]

# Every table, so Supabase's Data API, which the browser's publishable key unlocks, returns nothing (concern 22).
ALL_TABLES = [*RECORD_TABLES, "people", "app_state", "alembic_version"]


def upgrade() -> None:
    op.create_table(
        "people",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
    )
    op.create_table(
        "app_state",
        sa.Column("key", sa.String(60), primary_key=True),
        sa.Column("value", sa.String(200), nullable=False),
    )
    for table in RECORD_TABLES:
        # SQLite can't add a foreign key in place, so batch mode rebuilds the table there (Postgres alters it).
        with op.batch_alter_table(table) as batch:
            batch.add_column(
                sa.Column("created_by", sa.String(36), sa.ForeignKey("people.id", name=f"fk_{table}_created_by"))
            )
            batch.add_column(
                sa.Column("updated_by", sa.String(36), sa.ForeignKey("people.id", name=f"fk_{table}_updated_by"))
            )
    if op.get_context().dialect.name == "postgresql":
        for table in ALL_TABLES:
            # The one place with raw SQL: SQLAlchemy has no construct for row level security.
            op.execute(f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY')
