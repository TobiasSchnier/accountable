"""The stage rules from spec section 3, through editing and through moving."""

import pytest

from backend.tests.conftest import TODAY

PROBABILITY = {"New": 10, "Qualified": 20, "Proposal": 40, "Negotiation": 60, "Won": 100, "Lost": 0}


def change_stage(client, deal, stage, how):
    if how == "edit":
        response = client.put(f"/api/deals/{deal['id']}", json={**deal, "stage": stage})
        assert response.status_code == 200, response.text
        return response.json()
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": stage, "index": 0})
    assert response.status_code == 200, response.text
    return response.json()["deal"]


def timeline(client, deal):
    return client.get(f"/api/deals/{deal['id']}/timeline").json()


both_routes = pytest.mark.parametrize("how", ["edit", "move"])


@pytest.mark.parametrize("stage", list(PROBABILITY))
@both_routes
def test_each_stage_has_its_usual_probability(client, make, stage, how):
    deal = make.deal(stage="Proposal" if stage == "New" else "New")
    assert change_stage(client, deal, stage, how)["probability"] == PROBABILITY[stage]


@both_routes
def test_a_stage_change_adds_an_entry_with_from_and_to(client, make, how):
    deal = make.deal(stage="Proposal")
    change_stage(client, deal, "Negotiation", how)
    entries = timeline(client, deal)
    assert len(entries) == 1
    assert entries[0]["type"] == "stage_change"
    assert (entries[0]["from_stage"], entries[0]["to_stage"]) == ("Proposal", "Negotiation")
    assert entries[0]["occurred_at"].startswith(TODAY.isoformat())


@both_routes
def test_no_entry_when_the_stage_stays(client, make, how):
    deal = make.deal(stage="Proposal")
    change_stage(client, deal, "Proposal", how)
    assert timeline(client, deal) == []


@pytest.mark.parametrize("stage", ["Won", "Lost"])
@both_routes
def test_won_and_lost_set_the_close_date_to_today(client, make, stage, how):
    deal = make.deal(stage="Negotiation", close_date="2027-03-01")
    assert change_stage(client, deal, stage, how)["close_date"] == TODAY.isoformat()


@both_routes
def test_close_date_can_be_edited_after_winning(client, make, how):
    deal = change_stage(client, make.deal(stage="Negotiation"), "Won", how)
    edited = client.put(f"/api/deals/{deal['id']}", json={**deal, "close_date": "2026-12-01"}).json()
    assert edited["close_date"] == "2026-12-01"


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_a_won_or_lost_deal_needs_a_close_date(client, make, stage):
    deal, contact = make.deal_with_contact(stage="Negotiation", close_date="2027-03-01")
    response = client.put(f"/api/deals/{deal['id']}", json={**deal, "stage": stage, "close_date": None})
    assert response.status_code == 422
    assert response.json()["errors"]["close_date"] == "Enter the date the deal was won or lost."
    # Nothing of the refused save is kept: no stage change, no entry, no new customer.
    assert client.get(f"/api/deals/{deal['id']}").json()["stage"] == "Negotiation"
    assert timeline(client, deal) == []
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "Lead"

    closed = change_stage(client, deal, stage, "move")
    cleared = client.put(f"/api/deals/{deal['id']}", json={**closed, "close_date": None})
    assert cleared.status_code == 422
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == TODAY.isoformat()


def test_winning_a_deal_with_no_close_date_in_the_form_gives_today(client, make):
    deal = make.deal(stage="Negotiation")
    assert deal["close_date"] is None
    won = client.put(f"/api/deals/{deal['id']}", json={**deal, "stage": "Won", "close_date": None})
    assert won.status_code == 200
    assert won.json()["close_date"] == TODAY.isoformat()


@pytest.mark.parametrize("closed", ["Won", "Lost"])
@both_routes
def test_reopening_clears_the_close_date_and_takes_the_new_probability(client, make, closed, how):
    deal = change_stage(client, make.deal(stage="Negotiation"), closed, how)
    reopened = change_stage(client, deal, "Proposal", how)
    assert reopened["close_date"] is None
    assert reopened["probability"] == 40
    assert timeline(client, deal)[0]["from_stage"] == closed


def test_reopening_in_the_form_keeps_a_newly_typed_close_date(client, make):
    deal = change_stage(client, make.deal(stage="Negotiation"), "Won", "edit")
    reopened = client.put(
        f"/api/deals/{deal['id']}", json={**deal, "stage": "Proposal", "close_date": "2027-02-01"}
    ).json()
    assert reopened["close_date"] == "2027-02-01"


@both_routes
def test_winning_makes_the_main_contact_a_customer_who_stays_one(client, make, how):
    deal, contact = make.deal_with_contact(stage="Negotiation")
    assert contact["status"] == "Lead"
    deal = change_stage(client, deal, "Won", how)
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "Customer"
    change_stage(client, deal, "Negotiation", how)
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "Customer"


@both_routes
def test_losing_leaves_the_contact_as_they_were(client, make, how):
    deal, contact = make.deal_with_contact(stage="Negotiation")
    change_stage(client, deal, "Lost", how)
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "Lead"


def test_stage_and_probability_changed_together_keeps_the_typed_probability(client, make):
    deal = make.deal(stage="Proposal")
    updated = client.put(f"/api/deals/{deal['id']}", json={**deal, "stage": "Negotiation", "probability": 75}).json()
    assert updated["probability"] == 75


def test_stage_alone_resets_a_hand_set_probability(client, make):
    deal = make.deal(stage="Proposal", probability=55)
    updated = client.put(f"/api/deals/{deal['id']}", json={**deal, "stage": "Negotiation"}).json()
    assert updated["probability"] == 60


def test_a_hand_set_probability_survives_an_edit_that_keeps_the_stage(client, make):
    deal = make.deal(stage="Proposal")
    deal = client.put(f"/api/deals/{deal['id']}", json={**deal, "probability": 55}).json()
    assert deal["probability"] == 55
    renamed = client.put(f"/api/deals/{deal['id']}", json={**deal, "name": "Renamed", "value": 99}).json()
    assert renamed["probability"] == 55
    no_probability = {k: v for k, v in deal.items() if k != "probability"}
    assert client.put(f"/api/deals/{deal['id']}", json=no_probability).json()["probability"] == 55


def test_moving_within_its_column_keeps_a_hand_set_probability(client, make):
    deal = make.deal(stage="Proposal", probability=55)
    moved = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Proposal", "index": 0}).json()
    assert moved["deal"]["probability"] == 55


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_a_deal_created_closed_gets_today_and_no_moved_entry(client, make, stage):
    deal = make.deal(stage=stage)
    assert deal["close_date"] == TODAY.isoformat()
    assert deal["probability"] == PROBABILITY[stage]
    assert timeline(client, deal) == []


@pytest.mark.parametrize("stage", ["Won", "Lost"])
def test_a_deal_created_closed_keeps_a_typed_close_date(client, make, stage):
    deal = make.deal(stage=stage, close_date="2026-12-04")
    assert deal["close_date"] == "2026-12-04"


def test_a_deal_created_in_won_promotes_its_contact(client, make):
    org = make.organization()
    contact = make.contact(organization_id=org["id"])
    make.deal(org["id"], stage="Won", contact_id=contact["id"])
    assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "Customer"


def test_a_new_open_deal_gets_no_moved_entry(client, make):
    assert timeline(client, make.deal(stage="Proposal")) == []
