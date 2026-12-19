"""The database connection. Everything else reaches the database through `get_engine()`."""

from pathlib import Path
from typing import Any

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, MetaData, Table, create_engine, event, insert, inspect
from sqlalchemy.engine import make_url

MIGRATIONS = Path(__file__).parent / "migrations"
FIRST_MIGRATION = "0001"

metadata = MetaData()

_engine: Engine | None = None


def _foreign_keys_on(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def make_engine(database_url: str) -> Engine:
    """A SQLite engine with foreign keys on, or a Postgres engine through psycopg 3."""
    url = make_url(database_url)
    if url.get_backend_name() == "sqlite":
        if url.database:
            Path(url.database).parent.mkdir(parents=True, exist_ok=True)
        engine = create_engine(url)
        event.listen(engine, "connect", _foreign_keys_on)
        return engine
    if url.drivername in ("postgres", "postgresql"):
        url = url.set(drivername="postgresql+psycopg")
    # Supabase's pooler drops idle connections, so each one is checked before use.
    return create_engine(url, pool_pre_ping=True)


def configure(database_url: str) -> Engine:
    """Points `get_engine()` at this database."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = make_engine(database_url)
    return _engine


def get_engine() -> Engine:
    if _engine is None:
        raise RuntimeError("The database isn't set up yet: call db.configure() first.")
    return _engine


def _alembic_config(connection: Connection) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS))
    config.attributes["connection"] = connection
    return config


def migrate(engine: Engine | None = None) -> None:
    """Applies the migrations that haven't run yet.

    A local file made before migrations existed has the tables but no history, so it is marked as at the first
    migration, which made those same tables, and the later ones then run on it with its data kept.
    """
    engine = engine or get_engine()
    if engine.dialect.name != "sqlite":
        _migrate(engine)
        return
    # Batch mode rebuilds SQLite tables by dropping the old one, which with foreign keys on would delete
    # through ON DELETE CASCADE. An engine of its own, without the pragma, leaves them off.
    plain = create_engine(engine.url)
    try:
        _migrate(plain)
    finally:
        plain.dispose()


def _migrate(engine: Engine) -> None:
    with engine.begin() as connection:
        config = _alembic_config(connection)
        tables = set(inspect(connection).get_table_names())
        if "organizations" in tables and "alembic_version" not in tables:
            command.stamp(config, FIRST_MIGRATION)
        command.upgrade(config, "head")


def insert_row(conn: Connection, table: Table, **values: Any) -> int:
    """Inserts one row into `table` and returns its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()
