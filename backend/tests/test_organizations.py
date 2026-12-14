def test_create_read_update(client):
    created = client.post("/api/organizations", json={"name": "Northwind Traders", "industry": "Retail"}).json()
    assert created["name"] == "Northwind Traders"
    assert created["website"] is None

    detail = client.get(f"/api/organizations/{created['id']}").json()
    assert detail["industry"] == "Retail"
    assert detail["contacts"] == [] and detail["deals"] == []

    updated = client.put(
        f"/api/organizations/{created['id']}", json={"name": "Northwind", "notes": "Prefers email."}
    ).json()
    assert updated["name"] == "Northwind"
    assert updated["notes"] == "Prefers email."
    assert updated["industry"] is None


def test_missing_organization_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404


def test_list_counts_contacts_open_deals_and_open_value(client, make):
    org = make.organization(name="Acme")
    make.contact(organization_id=org["id"])
    make.contact(organization_id=org["id"])
    make.deal(org["id"], value=1000, stage="New")
    make.deal(org["id"], value=2500, stage="Negotiation")
    make.deal(org["id"], value=9000, stage="Won")
    make.deal(org["id"], value=7000, stage="Lost")
    make.organization(name="Empty")

    rows = {r["name"]: r for r in client.get("/api/organizations").json()}
    assert rows["Acme"]["contact_count"] == 2
    assert rows["Acme"]["open_deal_count"] == 2
    assert rows["Acme"]["open_value"] == 3500
    assert rows["Empty"]["contact_count"] == 0
    assert rows["Empty"]["open_deal_count"] == 0
    assert rows["Empty"]["open_value"] == 0


def test_detail_includes_contacts_and_deals(client, make):
    org = make.organization()
    contact = make.contact(organization_id=org["id"], name="Ada", job_title="CTO")
    deal = make.deal(org["id"], name="Big one", contact_id=contact["id"])
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [(c["name"], c["job_title"], c["status"]) for c in detail["contacts"]] == [("Ada", "CTO", "Lead")]
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert detail["deals"][0]["stage"] == "New"


def test_website_gets_https_when_no_scheme(client):
    plain = client.post("/api/organizations", json={"name": "A", "website": "acme.example"}).json()
    assert plain["website"] == "https://acme.example"
    with_scheme = client.post("/api/organizations", json={"name": "B", "website": "http://b.example"}).json()
    assert with_scheme["website"] == "http://b.example"


def test_industries_lists_each_once_in_order(client, make):
    make.organization(industry="Software")
    make.organization(industry="Healthcare")
    make.organization(industry="Software")
    make.organization()
    assert client.get("/api/industries").json() == ["Healthcare", "Software"]
