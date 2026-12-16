"""Every dashboard figure, against a small fixed data set. Today is 13.12.2026."""

import pytest

from backend.crm.dashboard import last_12_months, month_start
from backend.tests.conftest import TODAY


@pytest.fixture
def data(client, make):
    org = make.organization()
    contact = make.contact(organization_id=org["id"])

    def deal(stage, value, close=None, **fields):
        created = make.deal(org["id"], stage=stage, value=value, close_date=close, **fields)
        if close and created["close_date"] != close:
            created = client.put(f"/api/deals/{created['id']}", json={**created, "close_date": close}).json()
        return created

    deals = {
        "new": deal("New", 10_000, "2027-01-20"),
        "qualified": deal("Qualified", 20_000, "2026-12-01"),  # late
        "proposal": deal("Proposal", 30_000, None, probability=50),
        "negotiation": deal("Negotiation", 40_000, "2026-12-12"),  # late
        "won_this_month": deal("Won", 5_000, "2026-12-02"),
        "won_last_month": deal("Won", 7_000, "2026-11-15"),
        "won_jan": deal("Won", 11_000, "2026-01-31"),  # the 12th month back, still in
        "won_13th_month": deal("Won", 99_000, "2025-12-31"),  # one month too far
        "lost_oct": deal("Lost", 8_000, "2026-10-10"),
        "lost_long_ago": deal("Lost", 8_000, "2025-06-10"),
    }
    activity = make.activity
    follow_ups = {
        "overdue_old": activity(contact_id=contact["id"], description="Overdue old", follow_up_date="2026-12-01"),
        "overdue": activity(deal_id=deals["new"]["id"], description="Overdue", follow_up_date="2026-12-12"),
        "today": activity(contact_id=contact["id"], description="Today", follow_up_date="2026-12-13"),
        "upcoming": activity(contact_id=contact["id"], description="Upcoming", follow_up_date="2026-12-20"),
        "done": activity(contact_id=contact["id"], description="Done", follow_up_date="2026-12-05", done=True),
    }
    return {"deals": deals, "follow_ups": follow_ups, "contact": contact}


@pytest.fixture
def figures(client, data):
    return client.get("/api/dashboard").json()


def test_today(figures):
    assert figures["today"] == TODAY.isoformat()


def test_open_pipeline_total_count_and_late(figures):
    assert figures["open"]["value"] == 100_000
    assert figures["open"]["count"] == 4
    assert figures["open"]["late_count"] == 2


def test_expected_revenue(figures):
    # 10% of 10,000 + 20% of 20,000 + 50% (typed) of 30,000 + 60% of 40,000
    assert figures["open"]["expected"] == 1_000 + 4_000 + 15_000 + 24_000


def test_won_revenue_and_count_over_the_last_12_months(figures):
    assert figures["won"]["revenue"] == 5_000 + 7_000 + 11_000
    assert figures["won"]["count"] == 3


def test_win_rate_by_count(figures):
    assert figures["won"]["lost_count"] == 1
    assert figures["won"]["win_rate"] == 75


def test_win_rate_with_nothing_closed(client):
    assert client.get("/api/dashboard").json()["won"]["win_rate"] is None


def test_months_with_empty_months_as_zero(figures):
    months = figures["months"]
    assert [m["month"] for m in months] == [f"2026-{m:02d}-01" for m in range(1, 13)]
    by_month = {m["month"]: m for m in months}
    assert by_month["2026-12-01"] == {"month": "2026-12-01", "revenue": 5_000, "won": 1, "lost": 0}
    assert by_month["2026-11-01"]["revenue"] == 7_000
    assert by_month["2026-01-01"]["revenue"] == 11_000
    assert by_month["2026-10-01"] == {"month": "2026-10-01", "revenue": 0, "won": 0, "lost": 1}
    assert by_month["2026-05-01"] == {"month": "2026-05-01", "revenue": 0, "won": 0, "lost": 0}


def test_funnel_counts_each_deal_at_its_stage_and_before_and_leaves_out_lost(figures):
    funnel = {f["stage"]: f for f in figures["funnel"]}
    assert list(funnel) == ["New", "Qualified", "Proposal", "Negotiation", "Won"]
    won_value = 5_000 + 7_000 + 11_000 + 99_000
    assert funnel["Won"] == {
        "stage": "Won",
        "count": 4,
        "value": won_value,
        "share": round(won_value * 100 / (40_000 + won_value)),
    }
    assert funnel["Negotiation"]["value"] == 40_000 + won_value
    assert funnel["Proposal"]["value"] == 70_000 + won_value
    assert funnel["Qualified"]["value"] == 90_000 + won_value
    assert funnel["New"]["value"] == 100_000 + won_value
    assert funnel["New"]["count"] == 8
    assert funnel["New"]["share"] is None


def test_open_pipeline_by_stage(figures):
    by_stage = {s["stage"]: s for s in figures["open"]["by_stage"]}
    assert list(by_stage) == ["New", "Qualified", "Proposal", "Negotiation"]
    assert by_stage["Proposal"] == {"stage": "Proposal", "count": 1, "value": 30_000, "expected": 15_000}
    assert by_stage["Negotiation"]["expected"] == 24_000


def test_follow_ups_grouped_with_done_left_out(figures):
    groups = figures["follow_ups"]
    assert [f["description"] for f in groups["overdue"]] == ["Overdue old", "Overdue"]
    assert [f["description"] for f in groups["today"]] == ["Today"]
    assert [f["description"] for f in groups["upcoming"]] == ["Upcoming"]
    assert groups["overdue"][1]["deal_name"]
    assert groups["today"][0]["contact_name"]


def test_marking_done_removes_a_follow_up(client, data):
    client.patch(f"/api/activities/{data['follow_ups']['today']['id']}", json={"done": True})
    assert client.get("/api/dashboard").json()["follow_ups"]["today"] == []


def test_the_10_most_recent_entries(client, make, data):
    contact = data["contact"]
    for day in range(1, 13):
        make.activity(contact_id=contact["id"], description=f"Day {day}", occurred_at=f"2026-11-{day:02d}T10:00:00")
    client.post(f"/api/deals/{data['deals']['new']['id']}/move", json={"stage": "Qualified", "index": 0})
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["type"] == "stage_change"
    assert recent[0]["deal_name"]
    times = [r["occurred_at"] for r in recent]
    assert times == sorted(times, reverse=True)


def test_winning_a_deal_raises_won_revenue_and_count(client, data):
    before = client.get("/api/dashboard").json()["won"]
    deal = data["deals"]["negotiation"]
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "index": 0})
    after = client.get("/api/dashboard").json()["won"]
    assert after["revenue"] == before["revenue"] + deal["value"]
    assert after["count"] == before["count"] + 1


def test_month_helpers():
    assert month_start(TODAY, 0).isoformat() == "2026-12-01"
    assert month_start(TODAY, 12).isoformat() == "2025-12-01"
    assert len(last_12_months(TODAY)) == 12
    assert last_12_months(TODAY)[0].isoformat() == "2026-01-01"
