"""Bad input gets a 422 with a message per field."""

import pytest


def errors(response):
    assert response.status_code == 422, response.text
    body = response.json()
    assert body["detail"]
    return body["errors"]


@pytest.mark.parametrize("path", ["/api/organizations", "/api/contacts"])
def test_missing_name(client, path):
    assert errors(client.post(path, json={}))["name"] == "Required."
    assert errors(client.post(path, json={"name": "   "}))["name"] == "Required."


@pytest.mark.parametrize("path", ["/api/organizations", "/api/contacts"])
def test_name_over_120_characters(client, path):
    assert errors(client.post(path, json={"name": "x" * 121}))["name"] == "Use 120 characters or fewer."
    assert client.post(path, json={"name": "x" * 120}).status_code == 201


def test_bad_email(client):
    assert errors(client.post("/api/contacts", json={"name": "A", "email": "not-an-email"}))["email"] == (
        "Enter a valid email address."
    )
    assert client.post("/api/contacts", json={"name": "A", "email": ""}).json()["email"] is None


def test_deal_rules(client, make):
    org = make.organization()
    base = {"name": "D", "organization_id": org["id"], "value": 100}
    assert errors(client.post("/api/deals", json={**base, "value": -1}))["value"] == "Must be 0 or more."
    assert errors(client.post("/api/deals", json={**base, "probability": 101}))["probability"] == "Must be 100 or less."
    assert errors(client.post("/api/deals", json={**base, "probability": -1}))["probability"] == "Must be 0 or more."
    assert "stage" in errors(client.post("/api/deals", json={**base, "stage": "Done"}))
    assert errors(client.post("/api/deals", json={**base, "value": "lots"}))["value"] == "Enter a whole number."
    assert errors(client.post("/api/deals", json={**base, "close_date": "13.12.2026"}))["close_date"] == (
        "Enter a valid date."
    )


def test_deal_with_no_organization(client):
    assert errors(client.post("/api/deals", json={"name": "D", "value": 1}))["organization_id"] == "Required."
    assert "organization_id" in errors(
        client.post("/api/deals", json={"name": "D", "value": 1, "organization_id": 999})
    )


def test_unknown_status(client):
    assert "status" in errors(client.post("/api/contacts", json={"name": "A", "status": "Friend"}))
    assert client.get("/api/contacts", params={"status": "Friend"}).status_code == 422


def test_contact_with_missing_organization(client):
    assert "organization_id" in errors(client.post("/api/contacts", json={"name": "A", "organization_id": 999}))


def test_several_fields_at_once(client):
    found = errors(client.post("/api/deals", json={"value": -5}))
    assert set(found) == {"name", "organization_id", "value"}
