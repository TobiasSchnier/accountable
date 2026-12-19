"""A database per test, copied from one migrated template, clients signed in as Dana or Sam or not at all,
a Supabase-mode app with signing keys made here, today fixed at 13.12.2026, and helpers to make records.

With `ACCOUNTABLE_TEST_DATABASE_URL` set to a local Postgres, the API tests run against it instead, emptied before
each test, to catch where Postgres and SQLite differ. Run it by hand: CI never sets it.
"""

import os
import shutil
from collections.abc import Iterator
from dataclasses import replace
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import jwt
import pytest
import time_machine
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient
from jwt.algorithms import ECAlgorithm
from sqlalchemy import delete
from sqlalchemy.engine import make_url

from backend import db, seed
from backend.app import create_app
from backend.auth import Person
from backend.auth.local import LOCAL_PEOPLE, LocalSignIn, load_or_make_key
from backend.crm.tables import activities, app_state, contacts, deals, organizations, people
from backend.settings import Settings, local_settings

TODAY = date(2026, 12, 13)
NOW = datetime(2026, 12, 13, 14, 30).astimezone()  # Local time, as the app uses

DANA = LOCAL_PEOPLE["dana@accountable.example"]
SAM = LOCAL_PEOPLE["sam@accountable.example"]

SUPABASE_URL = "https://project.supabase.example"
SUPABASE_KEY_ID = "supabase-test-key"

POSTGRES_URL = os.environ.get("ACCOUNTABLE_TEST_DATABASE_URL")


@pytest.fixture(autouse=True)
def frozen_today():
    with time_machine.travel(NOW, tick=False) as traveller:
        yield traveller


@pytest.fixture(scope="session")
def signing_key_path(tmp_path_factory) -> Path:
    path = tmp_path_factory.mktemp("keys") / "local-signing-key.pem"
    load_or_make_key(path)
    return path


@pytest.fixture(scope="session")
def stand_in(signing_key_path) -> LocalSignIn:
    return LocalSignIn(load_or_make_key(signing_key_path))


@pytest.fixture(scope="session")
def template_db(tmp_path_factory) -> Path:
    """Migrated and marked as having had its sample data, so a test starts on empty tables."""
    path = tmp_path_factory.mktemp("template") / "template.db"
    engine = db.configure(f"sqlite:///{path}")
    db.migrate()
    with engine.begin() as conn:
        seed._mark_loaded(conn)
    engine.dispose()
    return path


@pytest.fixture
def db_file(tmp_path, template_db) -> Path:
    path = tmp_path / "test.db"
    shutil.copy(template_db, path)
    return path


@pytest.fixture(scope="session")
def postgres_url() -> str | None:
    if POSTGRES_URL and "supabase" in (make_url(POSTGRES_URL).host or ""):
        pytest.exit("ACCOUNTABLE_TEST_DATABASE_URL must be a local Postgres, never Supabase.")
    if POSTGRES_URL:
        db.configure(POSTGRES_URL)
        db.migrate()
    return POSTGRES_URL


@pytest.fixture
def database_url(db_file, postgres_url) -> str:
    """The test's own SQLite copy, or the local Postgres emptied, with the sample data marked as loaded."""
    if postgres_url is None:
        return f"sqlite:///{db_file}"
    with db.configure(postgres_url).begin() as conn:
        for table in (activities, deals, contacts, organizations, people, app_state):
            conn.execute(delete(table))
        seed._mark_loaded(conn)
    return postgres_url


@pytest.fixture
def settings(db_file, database_url, signing_key_path) -> Settings:
    settings = local_settings(db_path=db_file, key_path=signing_key_path)
    # No built frontend, whether or not `npm run build` has made one in the repo.
    return replace(settings, database_url=database_url, frontend_dist=db_file.parent / "no-build")


@pytest.fixture
def app(settings) -> FastAPI:
    return create_app(settings)


def signed_in(app: FastAPI, token: str | None) -> TestClient:
    return TestClient(app, headers={"Authorization": f"Bearer {token}"} if token else {})


@pytest.fixture
def client(app, stand_in) -> Iterator[TestClient]:
    """Signed in as Dana Ortiz, on empty tables."""
    with signed_in(app, stand_in.token_for(DANA)) as test_client:
        yield test_client


@pytest.fixture
def sam_client(app, stand_in, client) -> Iterator[TestClient]:
    """Signed in as Sam Lee, on the same database as `client`."""
    with signed_in(app, stand_in.token_for(SAM)) as test_client:
        yield test_client


@pytest.fixture
def anonymous_client(app) -> Iterator[TestClient]:
    with signed_in(app, None) as test_client:
        yield test_client


# Supabase mode, with keys made here instead of fetched from Supabase


@pytest.fixture(scope="session")
def supabase_key() -> ec.EllipticCurvePrivateKey:
    return ec.generate_private_key(ec.SECP256R1())


class SupabaseTokens:
    def __init__(self, key: ec.EllipticCurvePrivateKey):
        self.key = key

    def jwks(self) -> dict:
        jwk = ECAlgorithm.to_jwk(self.key.public_key(), as_dict=True)
        return {"keys": [{**jwk, "kid": SUPABASE_KEY_ID, "alg": "ES256", "use": "sig"}]}

    def token(self, person: Person = DANA, *, key=None, expires_in=timedelta(hours=1), **claims) -> str:
        now = datetime.now(UTC)
        body = {
            "sub": person.id,
            "email": person.email,
            "aud": "authenticated",
            "role": "authenticated",
            "user_metadata": {"display_name": person.name},
            "iat": now,
            "exp": now + expires_in,
            **claims,
        }
        return jwt.encode(body, key or self.key, algorithm="ES256", headers={"kid": SUPABASE_KEY_ID})


@pytest.fixture
def supabase_tokens(supabase_key, monkeypatch) -> SupabaseTokens:
    tokens = SupabaseTokens(supabase_key)
    monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda _client: tokens.jwks())
    return tokens


@pytest.fixture
def supabase_settings_for_tests(database_url, tmp_path) -> Settings:
    return Settings(
        mode="supabase",
        database_url=database_url,
        frontend_dist=tmp_path / "dist",
        supabase_url=SUPABASE_URL,
        publishable_key="sb_publishable_test",
    )


@pytest.fixture
def supabase_app(supabase_settings_for_tests, supabase_tokens) -> Iterator[FastAPI]:
    app = create_app(supabase_settings_for_tests)
    with TestClient(app):  # Runs the start-up once
        yield app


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
