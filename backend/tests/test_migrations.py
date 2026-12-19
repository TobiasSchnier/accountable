"""The migrations: a new database, a local file from before migrations existed, and row level security on Postgres."""

import io
from datetime import date, datetime

import pytest
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import Engine, MetaData, Table, event, func, insert, inspect, select
from sqlalchemy.exc import IntegrityError

from backend import db
from backend.crm.tables import activities, contacts, deals, organizations

# Every table after the last migration. A new table fails the first test until it is added here, and then the
# row level security test until its migration switches row level security on for it (concern 22).
TABLES = ["organizations", "contacts", "deals", "activities", "people", "app_state", "alembic_version"]


@pytest.fixture
def engine(tmp_path):
    engine = db.configure(f"sqlite:///{tmp_path / 'new.db'}")
    yield engine
    engine.dispose()


def test_a_new_database_ends_with_the_schema_of_tables_py(engine):
    db.migrate()
    with engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
        assert set(inspect(conn).get_table_names()) == set(TABLES)


def test_the_activity_still_needs_one_target_after_the_migrations(engine):
    db.migrate()
    now = datetime.now()
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(activities).values(
                type="note", description="", occurred_at=now, done=False, created_at=now, updated_at=now
            )
        )


def test_migrating_again_changes_nothing(engine):
    db.migrate()
    db.migrate()
    with engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []


def make_file_the_old_way(engine: Engine) -> None:
    """The four tables as they were before migrations, with no migration history, and a few linked records."""
    with engine.begin() as conn:
        config = db._alembic_config(conn)
        command.upgrade(config, db.FIRST_MIGRATION)
        Table("alembic_version", MetaData(), autoload_with=conn).drop(conn)
    now = datetime.now()
    stamp = {"created_at": now, "updated_at": now}
    with engine.begin() as conn:
        legacy = MetaData()
        old = {name: Table(name, legacy, autoload_with=conn) for name in ("organizations", "contacts", "deals")}
        conn.execute(insert(old["organizations"]).values(id=1, name="Halden Logistics", **stamp))
        conn.execute(insert(old["contacts"]).values(id=1, name="Mara", organization_id=1, status="Customer", **stamp))
        deal = {"stage": "Won", "value": 100, "probability": 100, "close_date": date(2026, 12, 1), "position": 0}
        conn.execute(insert(old["deals"]).values(id=1, name="Fleet", organization_id=1, contact_id=1, **deal, **stamp))
        old_activities = Table("activities", legacy, autoload_with=conn)
        conn.execute(
            insert(old_activities).values(
                type="note", deal_id=1, description="Hi", occurred_at=now, done=False, **stamp
            )
        )


def test_a_file_made_the_old_way_is_stamped_and_migrated_with_its_data_kept(engine):
    make_file_the_old_way(engine)
    db.migrate()
    with engine.connect() as conn:
        assert compare_metadata(MigrationContext.configure(conn), db.metadata) == []
        for table in (organizations, contacts, deals, activities):
            assert conn.scalar(select(func.count()).select_from(table)) == 1, table.name
        assert conn.scalar(select(deals.c.contact_id)) == 1
        assert conn.scalar(select(organizations.c.created_by)) is None


def offline_sql(dialect: str) -> str:
    config = Config()
    config.set_main_option("script_location", str(db.MIGRATIONS))
    config.attributes["dialect_name"] = dialect
    config.output_buffer = io.StringIO()
    command.upgrade(config, "head", sql=True)
    return config.output_buffer.getvalue()


def test_row_level_security_is_switched_on_for_every_table_on_postgres():
    sql = offline_sql("postgresql")
    for table in TABLES:
        assert f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY' in sql


def test_row_level_security_isnt_attempted_on_sqlite(engine):
    statements: list[str] = []

    def record(_conn, _cursor, statement: str, *_args):
        statements.append(statement)

    event.listen(Engine, "before_cursor_execute", record)
    try:
        db.migrate()
    finally:
        event.remove(Engine, "before_cursor_execute", record)
    assert any("CREATE TABLE people" in s for s in statements)
    assert not any("ROW LEVEL SECURITY" in s for s in statements)
