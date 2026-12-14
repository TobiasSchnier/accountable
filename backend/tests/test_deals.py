from datetime import timedelta

from backend.tests.conftest import TODAY


def test_create_takes_the_stage_probability(make):
    assert make.deal(stage="Proposal")["probability"] == 40
    assert make.deal()["probability"] == 10
    assert make.deal()["stage"] == "New"


def test_create_keeps_a_typed_probability(make):
    assert make.deal(stage="Proposal", probability=55)["probability"] == 55


def test_list_has_names_and_expected_revenue(client, make):
    deal, contact = make.deal_with_contact(value=10000, stage="Proposal")
    row = next(r for r in client.get("/api/deals").json() if r["id"] == deal["id"])
    assert row["contact_name"] == contact["name"]
    assert row["organization_name"]
    assert row["expected_revenue"] == 4000


def test_late_when_open_and_past_its_date(make):
    yesterday = (TODAY - timedelta(days=1)).isoformat()
    assert make.deal(stage="Proposal", close_date=yesterday)["is_late"] is True
    assert make.deal(stage="Proposal", close_date=TODAY.isoformat())["is_late"] is False
    assert make.deal(stage="Proposal", close_date=(TODAY + timedelta(days=1)).isoformat())["is_late"] is False
    assert make.deal(stage="Proposal")["is_late"] is False


def test_won_and_lost_are_never_late(client, make):
    yesterday = (TODAY - timedelta(days=30)).isoformat()
    for stage in ("Won", "Lost"):
        deal = make.deal(stage="New")
        body = {**deal, "stage": stage}
        updated = client.put(f"/api/deals/{deal['id']}", json=body).json()
        body = {**updated, "close_date": yesterday}
        assert client.put(f"/api/deals/{deal['id']}", json=body).json()["is_late"] is False


def test_main_contact_must_be_at_the_deals_organization(client, make):
    org = make.organization()
    elsewhere = make.contact(organization_id=make.organization()["id"])
    no_org = make.contact()
    for contact in (elsewhere, no_org):
        response = client.post(
            "/api/deals", json={"name": "X", "organization_id": org["id"], "value": 5, "contact_id": contact["id"]}
        )
        assert response.status_code == 422
        assert "contact_id" in response.json()["errors"]


def test_choosing_a_contact_from_another_organization_on_edit_is_refused(client, make):
    deal, _ = make.deal_with_contact()
    elsewhere = make.contact(organization_id=make.organization()["id"])
    response = client.put(f"/api/deals/{deal['id']}", json={**deal, "contact_id": elsewhere["id"]})
    assert response.status_code == 422


def test_changing_organization_clears_a_main_contact_who_isnt_there(client, make):
    deal, _ = make.deal_with_contact()
    other = make.organization()
    moved = client.put(f"/api/deals/{deal['id']}", json={**deal, "organization_id": other["id"]}).json()
    assert moved["organization_id"] == other["id"]
    assert moved["contact_id"] is None


def test_changing_organization_keeps_a_main_contact_who_is_there(client, make):
    deal, contact = make.deal_with_contact()
    other = make.organization()
    client.put(f"/api/contacts/{contact['id']}", json={**contact, "organization_id": other["id"]})
    moved = client.put(f"/api/deals/{deal['id']}", json={**deal, "organization_id": other["id"]}).json()
    assert moved["contact_id"] == contact["id"]


def test_a_contact_who_moves_organization_stays_main_contact(client, make):
    deal, contact = make.deal_with_contact()
    client.put(f"/api/contacts/{contact['id']}", json={**contact, "organization_id": make.organization()["id"]})
    assert client.get(f"/api/deals/{deal['id']}").json()["contact_id"] == contact["id"]
    edited = client.put(f"/api/deals/{deal['id']}", json={**deal, "name": "Renamed"}).json()
    assert edited["contact_id"] == contact["id"]


def test_new_deal_goes_to_the_bottom_of_its_column(make):
    first = make.deal(stage="Proposal")
    second = make.deal(stage="Proposal")
    assert second["position"] == first["position"] + 1
