"""The delete rules and the delete previews (spec section 3)."""

import pytest

from backend.crm import deals as deal_module


def ids(client, path):
    return {r["id"] for r in client.get(path).json()}


@pytest.fixture
def world(make):
    """An organization with two contacts and two deals, and activities on all of them."""
    org = make.organization(name="Northwind")
    ada = make.contact(organization_id=org["id"], name="Ada")
    bob = make.contact(organization_id=org["id"], name="Bob")
    deal_a = make.deal(org["id"], contact_id=ada["id"], stage="Proposal")
    deal_b = make.deal(org["id"], stage="New")
    make.activity(deal_id=deal_a["id"])
    make.activity(deal_id=deal_a["id"], follow_up_date="2026-12-20")
    make.activity(deal_id=deal_b["id"])
    make.activity(contact_id=ada["id"])
    make.activity(contact_id=ada["id"], follow_up_date="2026-12-01")
    make.activity(contact_id=bob["id"])
    other = make.deal(stage="Proposal")
    return {"org": org, "ada": ada, "bob": bob, "deal_a": deal_a, "deal_b": deal_b, "other": other}


def test_organization_delete_keeps_contacts_and_deletes_deals_and_their_activities(client, world):
    org = world["org"]
    client.post(f"/api/deals/{world['deal_a']['id']}/move", json={"stage": "Negotiation", "index": 0})
    preview = client.get(f"/api/organizations/{org['id']}/delete-preview").json()
    assert preview == {"contacts": 2, "deals": 2, "activities": 4}

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    for name in ("ada", "bob"):
        contact = client.get(f"/api/contacts/{world[name]['id']}").json()
        assert contact["organization_id"] is None
    assert ids(client, "/api/deals") == {world["other"]["id"]}
    timeline = client.get(f"/api/contacts/{world['ada']['id']}/timeline").json()
    assert len(timeline) == 2, "only Ada's own activities remain"
    assert all(e["contact_id"] == world["ada"]["id"] for e in timeline)


def test_contact_delete_removes_own_activities_and_keeps_deals(client, world):
    ada, deal_a = world["ada"], world["deal_a"]
    preview = client.get(f"/api/contacts/{ada['id']}/delete-preview").json()
    assert preview == {"activities": 2, "deals": 1}

    assert client.delete(f"/api/contacts/{ada['id']}").status_code == 204
    deal = client.get(f"/api/deals/{deal_a['id']}").json()
    assert deal["contact_id"] is None
    assert len(client.get(f"/api/deals/{deal_a['id']}/timeline").json()) == 2, "deal activities stay"
    assert client.get(f"/api/contacts/{world['bob']['id']}/timeline").json() != []


def test_deal_delete_removes_activities_and_stage_changes(client, world, make):
    deal_a = world["deal_a"]
    client.post(f"/api/deals/{deal_a['id']}/move", json={"stage": "Negotiation", "index": 0})
    preview = client.get(f"/api/deals/{deal_a['id']}/delete-preview").json()
    assert preview == {"activities": 3}

    assert client.delete(f"/api/deals/{deal_a['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal_a['id']}").status_code == 404
    ada_timeline = client.get(f"/api/contacts/{world['ada']['id']}/timeline").json()
    assert all(e["deal_id"] is None for e in ada_timeline)


def test_activity_delete_removes_only_itself(client, world):
    timeline = client.get(f"/api/deals/{world['deal_a']['id']}/timeline").json()
    assert client.delete(f"/api/activities/{timeline[0]['id']}").status_code == 204
    assert [e["id"] for e in client.get(f"/api/deals/{world['deal_a']['id']}/timeline").json()] == [timeline[1]["id"]]
    assert client.get(f"/api/deals/{world['deal_a']['id']}").status_code == 200


def test_previews_with_nothing_linked(client, make):
    org = make.organization()
    assert client.get(f"/api/organizations/{org['id']}/delete-preview").json() == {
        "contacts": 0,
        "deals": 0,
        "activities": 0,
    }
    assert client.get(f"/api/contacts/{make.contact()['id']}/delete-preview").json() == {"activities": 0, "deals": 0}


def test_a_failure_halfway_leaves_everything_as_it_was(client, world, monkeypatch):
    def fail(*_args):
        raise RuntimeError("disk full")

    monkeypatch.setattr(deal_module, "delete_deal_rows", fail)
    with pytest.raises(RuntimeError):
        client.delete(f"/api/organizations/{world['org']['id']}")

    assert client.get(f"/api/organizations/{world['org']['id']}").status_code == 200
    assert client.get(f"/api/contacts/{world['ada']['id']}").json()["organization_id"] == world["org"]["id"]
    assert len(client.get("/api/deals").json()) == 3


def test_deleting_a_deal_closes_the_gap_in_its_column(client, make):
    org = make.organization()
    first, second, third = (make.deal(org["id"], stage="New") for _ in range(3))
    client.delete(f"/api/deals/{second['id']}")
    positions = {d["id"]: d["position"] for d in client.get("/api/deals").json()}
    assert positions == {first["id"]: 0, third["id"]: 1}


def test_deleting_something_missing_is_404(client):
    for path in ("organizations", "contacts", "deals", "activities"):
        assert client.delete(f"/api/{path}/999").status_code == 404
