"""The CRM's tables, in SQLAlchemy Core."""

from datetime import datetime

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Column,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Table,
    Text,
)

from backend.db import metadata


def _now() -> datetime:
    return datetime.now().replace(microsecond=0)


def _timestamps() -> list[Column]:
    # No `onupdate`: the routes set `updated_at` only for changes that count (concern 17), not for renumbering.
    return [
        Column("created_at", DateTime, nullable=False, default=_now),
        Column("updated_at", DateTime, nullable=False, default=_now),
    ]


def _authors(table: str) -> list[Column]:
    """Who added the record and who last changed it. Null for the sample data, and `updated_by` until a change."""
    return [
        Column("created_by", String(36), ForeignKey("people.id", name=f"fk_{table}_created_by")),
        Column("updated_by", String(36), ForeignKey("people.id", name=f"fk_{table}_updated_by")),
    ]


# Everyone who has signed in, by their Supabase user id, so records can show who added them (concern 16).
people = Table(
    "people",
    metadata,
    Column("id", String(36), primary_key=True),
    Column("email", String(320), nullable=False),
    Column("name", String(200), nullable=False),
    *_timestamps(),
)

# Facts about the database itself, such as whether the sample data was loaded (concern 24).
app_state = Table(
    "app_state",
    metadata,
    Column("key", String(60), primary_key=True),
    Column("value", String(200), nullable=False),
)


organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("website", String(500)),
    Column("industry", String(120)),
    Column("notes", Text),
    *_timestamps(),
    *_authors("organizations"),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("email", String(320)),
    Column("phone", String(60)),
    Column("job_title", String(120)),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    Column("status", String(20), nullable=False, default="Lead"),
    *_timestamps(),
    *_authors("contacts"),
)

deals = Table(
    "deals",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String(120), nullable=False),
    Column("organization_id", Integer, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date),
    Column("position", Integer, nullable=False, default=0),
    *_timestamps(),
    *_authors("deals"),
)

activities = Table(
    "activities",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("contact_id", Integer, ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    Column("deal_id", Integer, ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    Column("description", Text, nullable=False, default=""),
    Column("occurred_at", DateTime, nullable=False),
    Column("follow_up_date", Date),
    Column("done", Boolean, nullable=False, default=False),
    Column("from_stage", String(20)),
    Column("to_stage", String(20)),
    *_timestamps(),
    *_authors("activities"),
    CheckConstraint("(contact_id IS NULL) != (deal_id IS NULL)", name="activity_has_one_target"),
)
