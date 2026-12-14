def test_newest_first(client, make):
    contact = make.contact()
    for when in ("2026-12-01T10:00:00", "2026-12-12T10:00:00", "2026-12-05T10:00:00"):
        make.activity(contact_id=contact["id"], occurred_at=when)
    entries = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert [e["occurred_at"][:10] for e in entries] == ["2026-12-12", "2026-12-05", "2026-12-01"]


def test_contact_timeline_includes_deals_they_lead_labelled_with_the_deal(client, make):
    deal, contact = make.deal_with_contact(name="Fleet telematics", stage="Proposal")
    make.activity(contact_id=contact["id"], description="Own note", occurred_at="2026-12-01T10:00:00")
    make.activity(deal_id=deal["id"], description="Deal call", type="call", occurred_at="2026-12-02T10:00:00")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Negotiation", "index": 0})
    make.activity(deal_id=make.deal()["id"], description="Someone else's deal")

    entries = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert [e["type"] for e in entries] == ["stage_change", "call", "note"]
    assert entries[0]["deal_name"] == "Fleet telematics"
    assert entries[1]["deal_name"] == "Fleet telematics"
    assert entries[2]["deal_name"] is None
    assert entries[2]["contact_name"] == contact["name"]


def test_changing_the_main_contact_moves_deal_entries_to_the_new_contact(client, make):
    deal, old = make.deal_with_contact()
    new = make.contact(organization_id=deal["organization_id"])
    make.activity(deal_id=deal["id"], description="Deal note")
    client.put(f"/api/deals/{deal['id']}", json={**deal, "contact_id": new["id"]})

    assert client.get(f"/api/contacts/{old['id']}/timeline").json() == []
    assert [e["description"] for e in client.get(f"/api/contacts/{new['id']}/timeline").json()] == ["Deal note"]


def test_deal_timeline_holds_its_activities_and_stage_changes(client, make):
    deal = make.deal(stage="New")
    make.activity(deal_id=deal["id"], occurred_at="2026-12-01T10:00:00")
    client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "index": 0})
    make.activity(contact_id=make.contact()["id"])
    entries = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["type"] for e in entries] == ["stage_change", "note"]
    assert client.get("/api/deals/999/timeline").status_code == 404
