import pytest


def test_new_contact_starts_as_lead(make):
    assert make.contact()["status"] == "Lead"


@pytest.mark.parametrize("status", ["Lead", "Qualified", "Customer"])
def test_list_filters_by_status(client, make, status):
    for each in ("Lead", "Qualified", "Customer", "Lead"):
        make.contact(status=each)
    rows = client.get("/api/contacts", params={"status": status}).json()
    assert rows and all(r["status"] == status for r in rows)
    assert len(rows) == (2 if status == "Lead" else 1)
    assert len(client.get("/api/contacts").json()) == 4


def test_list_includes_organization_name(client, make):
    org = make.organization(name="Acme")
    make.contact(name="Ada", organization_id=org["id"])
    make.contact(name="Bob")
    rows = {r["name"]: r for r in client.get("/api/contacts").json()}
    assert rows["Ada"]["organization_name"] == "Acme"
    assert rows["Bob"]["organization_name"] is None


def test_one_contact_includes_the_deals_they_lead(client, make):
    _deal, contact = make.deal_with_contact(name="Rollout")
    make.deal(name="Someone else's")
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert [d["name"] for d in detail["deals"]] == ["Rollout"]
    assert detail["deals"][0]["organization_name"]


def test_update(client, make):
    contact = make.contact(name="Ada")
    updated = client.put(f"/api/contacts/{contact['id']}", json={"name": "Ada L", "status": "Qualified"}).json()
    assert updated["name"] == "Ada L"
    assert updated["status"] == "Qualified"
