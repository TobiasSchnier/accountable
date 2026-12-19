"""Who added and who last changed each record (concern 17), including the changes the rules make."""

from datetime import timedelta

from backend import seed
from backend.tests.conftest import DANA, SAM, signed_in

DANA_OUT = {"id": DANA.id, "name": "Dana Ortiz", "initials": "DO"}
SAM_OUT = {"id": SAM.id, "name": "Sam Lee", "initials": "SL"}


def later(frozen_today, minutes: int = 5) -> None:
    frozen_today.shift(timedelta(minutes=minutes))


def test_creating_a_record_sets_who_added_it_and_nobody_as_who_changed_it(client, make):
    organization = make.organization()
    contact = make.contact(organization_id=organization["id"])
    deal = make.deal(organization["id"])
    activity = make.activity(contact_id=contact["id"])
    for record in (organization, contact, deal, activity):
        assert record["created_by"] == DANA_OUT
        assert record["updated_by"] is None
        assert record["updated_at"] == record["created_at"]


def test_the_person_comes_from_the_token_never_from_the_request(client):
    body = {"name": "Halden", "created_by": SAM.id, "updated_by": SAM.id}
    organization = client.post("/api/organizations", json=body).json()
    assert organization["created_by"] == DANA_OUT
    assert organization["updated_by"] is None


def test_sam_editing_danas_record_sets_who_changed_it_and_when(client, sam_client, make, frozen_today):
    organization = make.organization(name="Halden")
    later(frozen_today)
    changed = sam_client.put(f"/api/organizations/{organization['id']}", json={"name": "Halden Logistics"}).json()
    assert changed["created_by"] == DANA_OUT
    assert changed["updated_by"] == SAM_OUT
    assert changed["updated_at"] == "2026-12-13T14:35:00"
    assert changed["created_at"] == organization["created_at"]
    assert client.get(f"/api/organizations/{organization['id']}").json()["updated_by"] == SAM_OUT


def test_a_save_that_changes_nothing_isnt_a_change(client, sam_client, make):
    organization = make.organization(name="Halden", industry="Logistics")
    saved = sam_client.put(f"/api/organizations/{organization['id']}", json=organization).json()
    assert saved["updated_by"] is None
    deal = make.deal(organization["id"])
    assert sam_client.put(f"/api/deals/{deal['id']}", json=deal).json()["updated_by"] is None


def test_each_kind_of_edit_is_stamped(client, sam_client, make):
    deal, contact = make.deal_with_contact()
    follow_up = make.activity(contact_id=contact["id"], follow_up_date="2026-12-20")
    edited = [
        sam_client.put(f"/api/contacts/{contact['id']}", json={**contact, "job_title": "CTO"}),
        sam_client.put(f"/api/deals/{deal['id']}", json={**deal, "value": 5000}),
        sam_client.put(
            f"/api/activities/{follow_up['id']}",
            json={**follow_up, "description": "Changed", "occurred_at": "2026-12-12T10:00:00"},
        ),
        sam_client.patch(f"/api/activities/{follow_up['id']}", json={"done": True}),
    ]
    assert [response.json()["updated_by"] for response in edited] == [SAM_OUT] * 4


def test_winning_a_deal_makes_its_contact_a_customer_changed_by_whoever_won_it(client, sam_client, make):
    deal, contact = make.deal_with_contact()
    assert contact["status"] == "Lead"
    sam_client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Won", "index": 0})
    customer = client.get(f"/api/contacts/{contact['id']}").json()
    assert (customer["status"], customer["updated_by"]) == ("Customer", SAM_OUT)


def test_deleting_an_organization_stamps_its_contacts_with_whoever_deleted_it(client, sam_client, make):
    organization = make.organization()
    contact = make.contact(organization_id=organization["id"])
    sam_client.delete(f"/api/organizations/{organization['id']}")
    kept = client.get(f"/api/contacts/{contact['id']}").json()
    assert (kept["organization_id"], kept["updated_by"]) == (None, SAM_OUT)


def test_deleting_a_contact_stamps_their_deals_with_whoever_deleted_them(client, sam_client, make):
    deal, contact = make.deal_with_contact()
    sam_client.delete(f"/api/contacts/{contact['id']}")
    kept = client.get(f"/api/deals/{deal['id']}").json()
    assert (kept["contact_id"], kept["updated_by"]) == (None, SAM_OUT)


def test_a_stage_change_is_added_by_whoever_moved_the_deal(client, sam_client, make):
    deal = make.deal()
    moved = sam_client.post(f"/api/deals/{deal['id']}/move", json={"stage": "Qualified", "index": 0}).json()
    assert moved["deal"]["updated_by"] == SAM_OUT
    entry = client.get(f"/api/deals/{deal['id']}/timeline").json()[0]
    assert (entry["type"], entry["created_by"]) == ("stage_change", SAM_OUT)


def test_renumbering_the_other_cards_stamps_nothing(client, sam_client, make, frozen_today):
    organization = make.organization()
    first, second, third = (make.deal(organization["id"]) for _ in range(3))
    later(frozen_today)
    sam_client.post(f"/api/deals/{third['id']}/move", json={"stage": "New", "index": 0})
    sam_client.post(f"/api/deals/{second['id']}/move", json={"stage": "Qualified", "index": 0})
    after = {deal["id"]: deal for deal in client.get("/api/deals").json()}
    for deal in (first, third):
        assert (after[deal["id"]]["updated_by"], after[deal["id"]]["updated_at"]) == (None, deal["updated_at"])
    assert after[second["id"]]["updated_by"] == SAM_OUT


def test_timelines_and_the_dashboard_show_who_added_each_entry(client, sam_client, make):
    deal, contact = make.deal_with_contact()
    sam_client.post("/api/activities", json={"type": "call", "description": "Called", "deal_id": deal["id"]})
    make.activity(contact_id=contact["id"], follow_up_date="2026-12-13")
    deal_timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert [e["created_by"]["name"] for e in deal_timeline] == ["Sam Lee"]
    dashboard = client.get("/api/dashboard").json()
    assert {e["created_by"]["name"] for e in dashboard["recent"]} == {"Dana Ortiz", "Sam Lee"}
    assert dashboard["follow_ups"]["today"][0]["created_by"] == DANA_OUT


def test_sample_records_have_nobody_set(client):
    seed.seed()
    organization = client.get("/api/organizations").json()[0]
    assert (organization["created_by"], organization["updated_by"]) == (None, None)
    entry = client.get("/api/dashboard").json()["recent"][0]
    assert entry["created_by"] is None


def test_lists_carry_who_added_each_record(client, make):
    make.deal_with_contact()
    for kind in ("organizations", "contacts", "deals"):
        assert client.get(f"/api/{kind}").json()[0]["created_by"] == DANA_OUT


def test_someone_removed_from_supabase_keeps_their_name_on_their_records(supabase_app, supabase_tokens):
    with signed_in(supabase_app, supabase_tokens.token(SAM)) as sam:
        organization = sam.post("/api/organizations", json={"name": "Halden"}).json()
    # Sam is removed in Supabase: his tokens stop, but Dana still sees his name.
    with signed_in(supabase_app, supabase_tokens.token(DANA)) as dana:
        assert dana.get(f"/api/organizations/{organization['id']}").json()["created_by"] == SAM_OUT
