"""A temporary database per test, a client, today fixed at 13.12.2026, and helpers to make records."""

from datetime import date, datetime

import pytest
import time_machine
from fastapi.testclient import TestClient

from backend import db
from backend.main import app

TODAY = date(2026, 12, 13)
NOW = datetime(2026, 12, 13, 14, 30).astimezone()  # Local time, as the app uses


@pytest.fixture(autouse=True)
def frozen_today():
    with time_machine.travel(NOW, tick=False) as traveller:
        yield traveller


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    db.reset_engine()
    yield path
    db.reset_engine()


@pytest.fixture
def client(db_file):
    """A client on an empty database: the tables exist, so start-up doesn't seed it."""
    db.create_all()
    with TestClient(app) as test_client:
        yield test_client


class Maker:
    """Small helpers to make records through the API, with sensible defaults."""

    def __init__(self, client: TestClient):
        self.client = client
        self._n = 0

    def _next(self) -> int:
        self._n += 1
        return self._n

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, **fields) -> dict:
        return self._post("/api/organizations", {"name": f"Org {self._next()}", **fields})

    def contact(self, **fields) -> dict:
        return self._post("/api/contacts", {"name": f"Person {self._next()}", **fields})

    def deal(self, organization_id: int | None = None, **fields) -> dict:
        if organization_id is None:
            organization_id = self.organization()["id"]
        body = {"name": f"Deal {self._next()}", "organization_id": organization_id, "value": 1000, **fields}
        return self._post("/api/deals", body)

    def activity(self, **fields) -> dict:
        body = {"type": "note", "description": f"Note {self._next()}", **fields}
        return self._post("/api/activities", body)

    def deal_with_contact(self, **fields) -> tuple[dict, dict]:
        organization = self.organization()
        contact = self.contact(organization_id=organization["id"])
        deal = self.deal(organization["id"], contact_id=contact["id"], **fields)
        return deal, contact


@pytest.fixture
def make(client) -> Maker:
    return Maker(client)
