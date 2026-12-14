"""The sample data's counts and promises (spec section 7), and seeding on start-up."""

from collections import Counter
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert, select, text

from backend import db, seed
from backend.crm.dashboard import last_12_months
from backend.crm.tables import activities, contacts, deals, organizations
from backend.main import app
from backend.tests.conftest import TODAY

STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]


@pytest.fixture
def seeded(db_file):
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


def test_two_runs_give_the_same_records(db_file):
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


def test_a_new_database_is_created_and_seeded_on_start_up(db_file):
    assert not db_file.exists()
    with TestClient(app) as client:
        assert db_file.exists()
        assert len(client.get("/api/organizations").json()) == 25


def test_an_existing_database_is_left_alone(db_file):
    db.create_all()
    with db.get_engine().begin() as conn:
        conn.execute(insert(organizations).values(name="Only one"))
    with TestClient(app) as client:
        assert [o["name"] for o in client.get("/api/organizations").json()] == ["Only one"]


def test_foreign_keys_are_on(db_file):
    with db.get_engine().connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_the_dashboard_is_full_from_the_sample_data(db_file):
    seed.seed()
    with TestClient(app) as client:
        figures = client.get("/api/dashboard").json()
    assert figures["open"]["count"] == 30
    assert figures["won"]["count"] == 20
    assert all(m["won"] >= 1 for m in figures["months"])
    assert len(figures["recent"]) == 10
    assert figures["follow_ups"]["overdue"] and figures["follow_ups"]["today"] and figures["follow_ups"]["upcoming"]


@pytest.mark.parametrize("moment", ["2027-01-01T00:02", "2027-03-31T23:50", "2028-02-29T12:00"])
def test_the_promises_hold_on_other_days(db_file, moment):
    import time_machine
    from datetime import datetime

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
