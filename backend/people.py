"""People: their names and initials, and the row kept for each person who signs in (concern 16)."""

import re
import threading
from datetime import datetime
from typing import Any

from sqlalchemy import Connection, Select, Table, insert, select, update
from sqlalchemy.exc import IntegrityError

from backend.auth import Person
from backend.crm.tables import people
from backend.db import get_engine

WORD_BREAKS = re.compile(r"[\s._-]+")


def display_name(email: str, user_metadata: dict[str, Any] | None) -> str:
    """`display_name` from the Supabase user metadata, or else the part of the email before the @."""
    name = (user_metadata or {}).get("display_name")
    if isinstance(name, str) and name.strip():
        return name.strip()
    return email.split("@", 1)[0]


def initials(name: str) -> str:
    """The first letter of the first and of the last word, in capitals. One word gives one letter."""
    words = [word for word in WORD_BREAKS.split(name) if word]
    if not words:
        return "?"
    letters = words[0][0] if len(words) == 1 else words[0][0] + words[-1][0]
    return letters.upper()


def person_from_claims(claims: dict[str, Any]) -> Person:
    email = claims.get("email") or ""
    return Person(id=claims["sub"], email=email, name=display_name(email, claims.get("user_metadata")))


def person_out(person_id: str | None, name: str | None) -> dict[str, str] | None:
    """A person as the API shows them, or None for the sample data."""
    if person_id is None or name is None:
        return None
    return {"id": person_id, "name": name, "initials": initials(name)}


# Who added and who last changed a record (concern 17)


def added_by(person: Person) -> dict[str, Any]:
    return {"created_by": person.id}


def changed_by(person: Person) -> dict[str, Any]:
    """Stamps a change that counts. `updated_by` stays null until the record's first one."""
    return {"updated_by": person.id, "updated_at": datetime.now().replace(microsecond=0)}


def differs(stored: dict[str, Any], values: dict[str, Any]) -> bool:
    """Whether saving `values` changes any of the stored record's fields, so a save with no change isn't stamped."""
    return any(stored.get(field) != value for field, value in values.items())


def with_authors(query: Select, table: Table) -> Select:
    """Adds the names of who added and who last changed each row of `table`."""
    creator = people.alias(f"{table.name}_creator")
    changer = people.alias(f"{table.name}_changer")
    return (
        query.add_columns(creator.c.name.label("created_by_name"), changer.c.name.label("updated_by_name"))
        .join_from(table, creator, creator.c.id == table.c.created_by, isouter=True)
        .join_from(table, changer, changer.c.id == table.c.updated_by, isouter=True)
    )


def authors_out(row: dict[str, Any]) -> dict[str, Any]:
    """Turns the ids and names `with_authors` added into people, as the API shows them."""
    data = dict(row)
    data["created_by"] = person_out(data["created_by"], data.pop("created_by_name"))
    data["updated_by"] = person_out(data["updated_by"], data.pop("updated_by_name"))
    return data


class PeopleStore:
    """Saves each signed-in person, writing only when their email or name changed since this process last saw them."""

    def __init__(self) -> None:
        self._seen: dict[str, Person] = {}
        self._lock = threading.Lock()

    def save(self, person: Person) -> None:
        with self._lock:
            if self._seen.get(person.id) == person:
                return
        try:
            with get_engine().begin() as conn:
                _upsert(conn, person)
        except IntegrityError:
            pass  # Another request saved this new person at the same moment.
        with self._lock:
            self._seen[person.id] = person


def _upsert(conn: Connection, person: Person) -> None:
    stored = conn.execute(select(people.c.email, people.c.name).where(people.c.id == person.id)).first()
    now = datetime.now().replace(microsecond=0)
    if stored is None:
        conn.execute(
            insert(people).values(id=person.id, email=person.email, name=person.name, created_at=now, updated_at=now)
        )
    elif (stored.email, stored.name) != (person.email, person.name):
        conn.execute(
            update(people).where(people.c.id == person.id).values(email=person.email, name=person.name, updated_at=now)
        )
