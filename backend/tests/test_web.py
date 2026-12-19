"""Serving the built frontend: index.html at every page address, with the settings the browser needs to sign in."""

import json
import re
from dataclasses import replace

import pytest
from fastapi.testclient import TestClient

from backend.app import create_app
from backend.settings import local_settings
from backend.tests.conftest import SUPABASE_URL, signed_in

INDEX = "<!doctype html><html><head><title>Accountable</title></head><body><div id=root></div></body></html>"


def build_frontend(dist) -> None:
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDEX)
    (dist / "assets" / "app.js").write_text("console.log('app')")


@pytest.fixture
def built(supabase_settings_for_tests, supabase_tokens):
    build_frontend(supabase_settings_for_tests.frontend_dist)
    with TestClient(create_app(supabase_settings_for_tests)) as client:
        yield client


def page_config(html: str) -> dict:
    found = re.search(r'<script type="application/json" id="accountable-config">(.*?)</script>', html)
    assert found, html
    return json.loads(found.group(1))


@pytest.mark.parametrize("address", ["/", "/deals/12", "/organizations", "/no-such-page"])
def test_every_page_address_gets_index_html_with_the_sign_in_settings(built, address):
    response = built.get(address)
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/html")
    assert page_config(response.text) == {"supabaseUrl": SUPABASE_URL, "supabasePublishableKey": "sb_publishable_test"}
    assert "sqlite" not in response.text and "DATABASE_URL" not in response.text


def test_the_built_files_are_served(built):
    response = built.get("/assets/app.js")
    assert response.status_code == 200
    assert response.text == "console.log('app')"


def test_an_unknown_api_address_still_refuses_without_a_token(built, supabase_tokens):
    assert built.get("/api/no-such-thing").status_code == 401
    with signed_in(built.app, supabase_tokens.token()) as client:
        response = client.get("/api/no-such-thing")
        assert (response.status_code, response.json()) == (404, {"detail": "Not Found"})
        assert client.get("/api/deals/999").json() == {"detail": "Deal not found."}


def test_the_built_app_doesnt_publish_its_api_description(built):
    assert built.get("/openapi.json").headers["content-type"].startswith("text/html")


def test_locally_the_page_has_no_config_so_the_stand_in_is_used(tmp_path, signing_key_path):
    dist = tmp_path / "dist"
    build_frontend(dist)
    settings = local_settings(db_path=tmp_path / "local.db", key_path=signing_key_path)
    settings = replace(settings, frontend_dist=dist)
    with TestClient(create_app(settings)) as client:
        response = client.get("/contacts")
    assert response.status_code == 200
    assert "accountable-config" not in response.text


def test_without_a_build_nothing_is_served_outside_the_api(client):
    assert client.get("/deals").status_code == 404
