"""The database connection. Everything else reaches the database through `get_engine()`."""

import os
from pathlib import Path
from typing import Any

from sqlalchemy import Connection, Engine, MetaData, Table, create_engine, event, insert

DEFAULT_PATH = "data/accountable.db"

metadata = MetaData()

_engine: Engine | None = None


def db_path() -> Path:
    return Path(os.environ.get("ACCOUNTABLE_DB", DEFAULT_PATH))


def _foreign_keys_on(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def get_engine() -> Engine:
    """The engine for the database at `db_path()`, created on first use."""
    global _engine
    if _engine is None:
        path = db_path()
        path.parent.mkdir(parents=True, exist_ok=True)
        _engine = create_engine(f"sqlite:///{path}")
        event.listen(_engine, "connect", _foreign_keys_on)
    return _engine


def reset_engine() -> None:
    """Forgets the engine, so the next `get_engine()` reads `ACCOUNTABLE_DB` again."""
    global _engine
    if _engine is not None:
        _engine.dispose()
    _engine = None


def create_all() -> None:
    # Imported here so the tables are registered on `metadata` first.
    from backend.crm import tables  # noqa: F401

    metadata.create_all(get_engine())


def insert_row(conn: Connection, table: Table, **values: Any) -> int:
    """Inserts one row into `table` and returns its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()
