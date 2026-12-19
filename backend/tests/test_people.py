"""A person's name and initials (concern 16), and the row kept for each person who signs in."""

import pytest
from sqlalchemy import Engine, event, select

from backend import db
from backend.crm.tables import people
from backend.people import display_name, initials
from backend.tests.conftest import DANA, signed_in


def test_the_name_is_the_display_name():
    assert display_name("dana@team.example", {"display_name": "  Dana Ortiz "}) == "Dana Ortiz"


@pytest.mark.parametrize("metadata", [None, {}, {"display_name": ""}, {"display_name": "   "}, {"display_name": 7}])
def test_without_a_display_name_the_name_is_the_email_before_the_at(metadata):
    assert display_name("sam.lee@team.example", metadata) == "sam.lee"


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("Dana Ortiz", "DO"),
        ("sam.lee", "SL"),
        ("jo", "J"),
        ("Mary Ann van der Berg", "MB"),
        ("mary_jane-watson", "MW"),
        ("  lena  ", "L"),
        ("élodie durand", "ÉD"),
        ("", "?"),
    ],
)
def test_initials(name, expected):
    assert initials(name) == expected


def stored_people() -> dict[str, tuple[str, str]]:
    with db.get_engine().connect() as conn:
        return {row.id: (row.email, row.name) for row in conn.execute(select(people))}


def test_a_person_is_saved_when_they_first_sign_in(client):
    assert stored_people() == {}
    client.get("/api/me")
    assert stored_people() == {DANA.id: ("dana@accountable.example", "Dana Ortiz")}


def test_a_changed_name_is_saved(supabase_app, supabase_tokens):
    with signed_in(supabase_app, supabase_tokens.token()) as client:
        client.get("/api/me")
    renamed = supabase_tokens.token(user_metadata={"display_name": "Dana Ortiz-Berg"}, email="dana@team.example")
    with signed_in(supabase_app, renamed) as client:
        assert client.get("/api/me").json()["name"] == "Dana Ortiz-Berg"
    assert stored_people() == {DANA.id: ("dana@team.example", "Dana Ortiz-Berg")}


def test_requests_dont_write_the_person_again_when_nothing_changed(client):
    writes: list[str] = []

    def record(_conn, _cursor, statement: str, *_args):
        if statement.lstrip().upper().startswith(("INSERT INTO PEOPLE", "UPDATE PEOPLE")):
            writes.append(statement)

    event.listen(Engine, "before_cursor_execute", record)
    try:
        for _ in range(3):
            client.get("/api/me")
    finally:
        event.remove(Engine, "before_cursor_execute", record)
    assert len(writes) == 1
