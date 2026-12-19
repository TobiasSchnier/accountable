"""Runs the migrations on the connection `backend.db.migrate()` passes in, or writes their SQL for a dialect."""

from alembic import context

from backend.crm import tables  # noqa: F401  (registers the tables on the metadata)
from backend.db import metadata

config = context.config

if context.is_offline_mode():
    # Used by the tests to see the SQL a dialect would get, without a database.
    context.configure(dialect_name=config.attributes["dialect_name"], target_metadata=metadata, literal_binds=True)
else:
    context.configure(connection=config.attributes["connection"], target_metadata=metadata)

with context.begin_transaction():
    context.run_migrations()
