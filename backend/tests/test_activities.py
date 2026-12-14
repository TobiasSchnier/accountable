import pytest

from backend.tests.conftest import TODAY


def test_log_on_a_contact(client, make):
    contact = make.contact()
    activity = make.activity(contact_id=contact["id"], type="call", description="Agreed scope.")
    assert activity["contact_id"] == contact["id"]
    assert activity["deal_id"] is None
    assert activity["type"] == "call"
    assert activity["done"] is False
    assert activity["occurred_at"] == f"{TODAY.isoformat()}T14:30:00", "defaults to now"


def test_log_on_a_deal_with_a_follow_up(make):
    deal = make.deal()
    activity = make.activity(
        deal_id=deal["id"], type="email", follow_up_date="2026-12-20", occurred_at="2026-12-10T09:15:00"
    )
    assert activity["deal_id"] == deal["id"]
    assert activity["follow_up_date"] == "2026-12-20"
    assert activity["occurred_at"] == "2026-12-10T09:15:00"


def test_exactly_one_of_contact_or_deal(client, make):
    contact, deal = make.contact(), make.deal()
    for target in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}):
        response = client.post("/api/activities", json={"type": "note", "description": "x", **target})
        assert response.status_code == 422
        assert "contact_id" in response.json()["errors"]


def test_the_contact_or_deal_must_exist(client):
    response = client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999})
    assert response.status_code == 404


@pytest.mark.parametrize("kind", ["note", "call", "email"])
def test_description_is_required(client, make, kind):
    contact = make.contact()
    for description in ("", "   "):
        response = client.post(
            "/api/activities", json={"type": kind, "description": description, "contact_id": contact["id"]}
        )
        assert response.status_code == 422
        assert response.json()["errors"]["description"] == "Required."


def test_stage_change_cant_be_logged_by_hand(client, make):
    response = client.post(
        "/api/activities", json={"type": "stage_change", "description": "x", "deal_id": make.deal()["id"]}
    )
    assert response.status_code == 422


def test_edit(client, make):
    activity = make.activity(contact_id=make.contact()["id"])
    body = {
        "type": "email",
        "description": "Sent the price list.",
        "occurred_at": "2026-12-11T08:00:00",
        "follow_up_date": "2026-12-18",
    }
    edited = client.put(f"/api/activities/{activity['id']}", json=body).json()
    assert edited["type"] == "email"
    assert edited["description"] == "Sent the price list."
    assert edited["occurred_at"] == "2026-12-11T08:00:00"
    assert edited["follow_up_date"] == "2026-12-18"
    assert edited["contact_id"] == activity["contact_id"]


def test_delete(client, make):
    activity = make.activity(contact_id=make.contact()["id"])
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 204
    assert client.delete(f"/api/activities/{activity['id']}").status_code == 404


def test_stage_changes_cant_be_edited_or_deleted(client, make):
    deal = make.deal()
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "index": 0})
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    body = {"type": "note", "description": "x", "occurred_at": "2026-12-11T08:00:00"}
    assert client.put(f"/api/activities/{entry['id']}", json=body).status_code == 409
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 409
    assert client.patch(f"/api/activities/{entry['id']}", json={"done": True}).status_code == 409
    assert len(client.get(f"/api/deals/{deal['id']}/timeline").json()) == 1


def test_mark_done_and_not_done(client, make):
    activity = make.activity(contact_id=make.contact()["id"], follow_up_date="2026-12-12")
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": True}).json()["done"] is True
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": False}).json()["done"] is False


def test_only_follow_ups_can_be_marked_done(client, make):
    activity = make.activity(contact_id=make.contact()["id"])
    assert client.patch(f"/api/activities/{activity['id']}", json={"done": True}).status_code == 409
