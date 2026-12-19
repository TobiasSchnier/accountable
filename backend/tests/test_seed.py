"""The sample data's counts and promises (spec section 7), loading it once on start-up (concern 24), and the
seed command."""

from collections import Counter
from datetime import date, datetime

import pytest
import time_machine
from sqlalchemy import delete, func, insert, select, text

from backend import db, seed
from backend.app import create_app
from backend.crm.dashboard import last_12_months
from backend.crm.tables import activities, app_state, contacts, deals, organizations
from backend.settings import local_settings
from backend.tests.conftest import DANA, TODAY, signed_in

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]


@pytest.fixture
def configured(db_file):
    db.configure(f"sqlite:///{db_file}")
    return db_file


@pytest.fixture
def seeded(configured):
    seed.seed()
    with db.get_engine().connect() as conn:
        yield {
            "organizations": [dict(r._mapping) for r in conn.execute(select(organizations))],
            "contacts": [dict(r._mapping) for r in conn.execute(select(contacts))],
            "deals": [dict(r._mapping) for r in conn.execute(select(deals))],
            "activities": [dict(r._mapping) for r in conn.execute(select(activities))],
        }


def test_organizations(seeded):
    orgs = seeded["organizations"]
    assert len(orgs) == 25
    assert len({o["industry"] for o in orgs}) >= 6
    assert all(o["website"].endswith(".example") for o in orgs)


def test_contacts(seeded):
    people = seeded["contacts"]
    assert len(people) == 75
    statuses = Counter(p["status"] for p in people)
    assert statuses == {"Lead": 30, "Qualified": 20, "Customer": 25}
    assert 1 <= sum(1 for p in people if p["organization_id"] is None) <= 5
    per_org = Counter(p["organization_id"] for p in people if p["organization_id"])
    assert sum(1 for n in per_org.values() if n in (3, 4)) >= 15


def test_deals(seeded):
    all_deals = seeded["deals"]
    assert len(all_deals) == 60
    stages = Counter(d["stage"] for d in all_deals)
    assert set(stages) == set(STAGES)
    assert sum(stages[s] for s in STAGES[:4]) == 30
    assert (stages["Won"], stages["Lost"]) == (20, 10)
    open_deals = [d for d in all_deals if d["stage"] in STAGES[:4]]
    assert all(5_000 <= d["value"] <= 250_000 for d in open_deals)
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) in (4, 5)
    assert all(d["close_date"] <= date(2027, 4, 30) for d in open_deals)


def test_won_deals_in_each_of_the_last_12_months(seeded):
    months = {(d["close_date"].year, d["close_date"].month) for d in seeded["deals"] if d["stage"] == "Won"}
    assert {(m.year, m.month) for m in last_12_months(TODAY)} <= months


def test_closed_deals_are_dated_no_later_than_today(seeded):
    assert all(d["close_date"] <= TODAY for d in seeded["deals"] if d["stage"] in ("Won", "Lost"))


def test_every_won_deals_main_contact_is_a_customer(seeded):
    status = {c["id"]: c["status"] for c in seeded["contacts"]}
    won = [d for d in seeded["deals"] if d["stage"] == "Won" and d["contact_id"]]
    assert won and all(status[d["contact_id"]] == "Customer" for d in won)


def test_main_contacts_belong_to_the_deals_organization(seeded):
    org_of = {c["id"]: c["organization_id"] for c in seeded["contacts"]}
    assert all(org_of[d["contact_id"]] == d["organization_id"] for d in seeded["deals"] if d["contact_id"])


def test_positions_are_0_to_n_minus_1_in_each_column(seeded):
    for stage in STAGES:
        positions = sorted(d["position"] for d in seeded["deals"] if d["stage"] == stage)
        assert positions == list(range(len(positions)))


def test_activities(seeded):
    entries = seeded["activities"]
    assert 180 <= len(entries) <= 220
    kinds = Counter(a["type"] for a in entries)
    assert all(kinds[k] >= 20 for k in ("note", "call", "email"))
    assert kinds["stage_change"] >= 20
    assert all(a["occurred_at"].date() <= TODAY for a in entries)


def test_follow_ups_overdue_today_and_upcoming(seeded):
    open_follow_ups = [a for a in seeded["activities"] if a["follow_up_date"] and not a["done"]]
    assert 8 <= len(open_follow_ups) <= 12
    dates = [a["follow_up_date"] for a in open_follow_ups]
    assert sum(1 for d in dates if d < TODAY) >= 2
    assert 1 <= sum(1 for d in dates if d == TODAY) <= 2
    upcoming = [d for d in dates if d > TODAY]
    assert upcoming and all((d - TODAY).days <= 14 for d in upcoming)


def test_sample_records_have_nobody_as_who_added_or_changed_them(seeded):
    for kind in ("organizations", "contacts", "deals", "activities"):
        assert all(r["created_by"] is None and r["updated_by"] is None for r in seeded[kind])


def test_two_runs_give_the_same_records(configured):
    def snapshot():
        with db.get_engine().connect() as conn:
            return {
                table.name: [
                    {k: v for k, v in r._mapping.items() if k not in ("created_at", "updated_at")}
                    for r in conn.execute(select(table).order_by(table.c.id))
                ]
                for table in (organizations, contacts, deals, activities)
            }

    seed.seed()
    first = snapshot()
    seed.seed()
    assert snapshot() == first


def start(path, key_path, stand_in):
    """Starts the local app on the database at `path`, signed in as Dana."""
    return signed_in(create_app(local_settings(db_path=path, key_path=key_path)), stand_in.token_for(DANA))


def organization_names(client) -> list[str]:
    return [o["name"] for o in client.get("/api/organizations").json()]


def test_a_new_database_is_created_and_seeded_on_first_start(tmp_path, signing_key_path, stand_in):
    path = tmp_path / "new.db"
    with start(path, signing_key_path, stand_in) as client:
        assert path.exists()
        assert len(organization_names(client)) == 25


def test_the_sample_data_isnt_loaded_again_after_every_record_is_deleted(tmp_path, signing_key_path, stand_in):
    path = tmp_path / "new.db"
    with start(path, signing_key_path, stand_in), db.get_engine().begin() as conn:
        for table in seed.RECORD_TABLES:
            conn.execute(delete(table))
    with start(path, signing_key_path, stand_in) as client:
        assert organization_names(client) == []


def test_a_database_with_records_is_only_marked_as_loaded(configured, signing_key_path, stand_in):
    now = datetime.now()
    with db.get_engine().begin() as conn:
        conn.execute(delete(app_state))
        conn.execute(insert(organizations).values(name="Only one", created_at=now, updated_at=now))
    with start(configured, signing_key_path, stand_in) as client:
        assert organization_names(client) == ["Only one"]
        with db.get_engine().connect() as conn:
            assert conn.scalar(select(app_state.c.value).where(app_state.c.key == seed.LOADED)) is not None


def test_foreign_keys_are_on(configured):
    with db.get_engine().connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


SUPABASE_DATABASE = "postgresql://user:secret@db.supabase.example:5432/postgres"


def test_the_seed_command_resets_the_local_file_only(tmp_path, monkeypatch, capsys):
    path = tmp_path / "local.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    monkeypatch.setenv("DATABASE_URL", SUPABASE_DATABASE)
    seed.main([])
    assert f"Sample data loaded into {path}." in capsys.readouterr().out
    assert db.get_engine().dialect.name == "sqlite"
    with db.get_engine().connect() as conn:
        assert conn.scalar(select(func.count()).select_from(organizations)) == 25


@pytest.fixture
def supabase_env(monkeypatch, tmp_path):
    """The three settings, in a folder with no settings file, and `seed()` replaced so nothing connects."""
    monkeypatch.setenv("DATABASE_URL", SUPABASE_DATABASE)
    monkeypatch.setenv("SUPABASE_URL", "https://project.supabase.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "sb_publishable_test")
    monkeypatch.chdir(tmp_path)
    seeded_into: list[str] = []
    monkeypatch.setattr(
        seed, "seed", lambda: seeded_into.append(db.get_engine().url.render_as_string(hide_password=True))
    )
    return seeded_into


def test_seeding_supabase_asks_first_and_stops_without_yes(supabase_env, monkeypatch, capsys):
    monkeypatch.setattr("builtins.input", lambda _prompt: "y")
    seed.main(["--supabase"])
    out = capsys.readouterr().out
    assert "deletes every organization, contact, deal and activity in Supabase (db.supabase.example)" in out
    assert "secret" not in out
    assert "Nothing changed." in out
    assert supabase_env == []


def test_seeding_supabase_goes_ahead_after_yes(supabase_env, monkeypatch, capsys):
    monkeypatch.setattr("builtins.input", lambda _prompt: "yes")
    seed.main(["--supabase"])
    assert supabase_env == ["postgresql+psycopg://user:***@db.supabase.example:5432/postgres"]
    assert "Sample data loaded into Supabase." in capsys.readouterr().out


def test_the_dashboard_is_full_from_the_sample_data(client):
    seed.seed()
    figures = client.get("/api/dashboard").json()
    assert figures["open"]["count"] == 30
    assert figures["won"]["count"] == 20
    assert all(m["won"] >= 1 for m in figures["months"])
    assert len(figures["recent"]) == 10
    assert figures["follow_ups"]["overdue"] and figures["follow_ups"]["today"] and figures["follow_ups"]["upcoming"]


@pytest.mark.parametrize("moment", ["2027-01-01T00:02", "2027-03-31T23:50", "2028-02-29T12:00"])
def test_the_promises_hold_on_other_days(configured, moment):
    when = datetime.fromisoformat(moment).astimezone()
    with time_machine.travel(when, tick=False):
        seed.seed()
        today = date.today()
        with db.get_engine().connect() as conn:
            all_deals = [dict(r._mapping) for r in conn.execute(select(deals))]
            entries = [dict(r._mapping) for r in conn.execute(select(activities))]
    won_months = {(d["close_date"].year, d["close_date"].month) for d in all_deals if d["stage"] == "Won"}
    assert {(m.year, m.month) for m in last_12_months(today)} <= won_months
    assert all(d["close_date"] <= today for d in all_deals if d["stage"] in ("Won", "Lost"))
    assert all(a["occurred_at"] <= when.replace(tzinfo=None) for a in entries)
