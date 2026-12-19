"""The token check on every /api route, the local stand-in, and GET /api/me."""

import re
from datetime import timedelta

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.auth.local import LocalSignIn, load_or_make_key
from backend.auth.middleware import is_api
from backend.tests.conftest import DANA, SAM, signed_in

SIGN_IN = {"detail": "Sign in to continue."}


def api_routes(app: FastAPI) -> list[tuple[str, str]]:
    """Every method and path under /api but the local sign-in, from the app's own description, with 1 for each id."""
    return [
        (method.upper(), re.sub(r"\{[^}]+\}", "1", path))
        for path, methods in app.openapi()["paths"].items()
        if is_api(path) and path != "/api/local-sign-in"
        for method in methods
    ]


def expect_every_route_refuses(client: TestClient) -> None:
    routes = api_routes(client.app)  # ty: ignore[invalid-argument-type]
    assert len(routes) > 25
    for method, path in routes:
        response = client.request(method, path, json={})
        assert (response.status_code, response.json()) == (401, SIGN_IN), f"{method} {path}"


def test_every_route_refuses_without_a_token(anonymous_client):
    expect_every_route_refuses(anonymous_client)


def test_every_route_refuses_a_token_that_isnt_a_bearer_token(app, stand_in):
    with TestClient(app, headers={"Authorization": f"Basic {stand_in.token_for(DANA)}"}) as client:
        expect_every_route_refuses(client)


def test_every_route_refuses_an_expired_token(app, stand_in, frozen_today):
    token = stand_in.token_for(DANA)
    frozen_today.shift(timedelta(days=31))
    with signed_in(app, token) as client:
        expect_every_route_refuses(client)


def test_every_route_refuses_a_token_signed_with_another_key(app, tmp_path):
    forger = LocalSignIn(ec.generate_private_key(ec.SECP256R1()))
    with signed_in(app, forger.token_for(DANA)) as client:
        expect_every_route_refuses(client)


@pytest.mark.parametrize(
    "token_kind",
    ["expired", "other key", "wrong audience", "not a signed-in user", "no email", "stand-in", "not a token"],
)
def test_the_supabase_app_refuses_bad_tokens_on_every_route(supabase_app, supabase_tokens, stand_in, token_kind):
    other_key = ec.generate_private_key(ec.SECP256R1())
    token = {
        "expired": lambda: supabase_tokens.token(expires_in=timedelta(seconds=-1)),
        "other key": lambda: supabase_tokens.token(key=other_key),
        "wrong audience": lambda: supabase_tokens.token(aud="anon"),
        "not a signed-in user": lambda: supabase_tokens.token(role="anon"),
        "no email": lambda: supabase_tokens.token(email=""),
        "stand-in": lambda: stand_in.token_for(DANA),
        "not a token": lambda: "not-a-token",
    }[token_kind]()
    with signed_in(supabase_app, token) as client:
        expect_every_route_refuses(client)


def test_the_supabase_app_accepts_supabases_tokens(supabase_app, supabase_tokens):
    with signed_in(supabase_app, supabase_tokens.token(SAM)) as client:
        assert client.get("/api/me").json()["name"] == "Sam Lee"
        assert client.get("/api/organizations").status_code == 200


def test_the_supabase_app_answers_503_when_it_cant_fetch_the_keys(supabase_app, supabase_tokens, monkeypatch):
    def unreachable(_client):
        raise jwt.PyJWKClientConnectionError("Fail to fetch data from the url, err: timed out")

    token = supabase_tokens.token(SAM)
    with signed_in(supabase_app, token) as client:
        monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", unreachable)
        response = client.get("/api/me")
        assert (response.status_code, response.json()) == (
            503,
            {"detail": "Couldn't check your sign-in. Try again in a moment."},
        )
        # Once Supabase answers again, the same token works: nothing was signed out.
        monkeypatch.setattr(jwt.PyJWKClient, "fetch_data", lambda _client: supabase_tokens.jwks())
        assert client.get("/api/me").json()["name"] == "Sam Lee"


def test_401_comes_before_bad_input_and_unknown_addresses(anonymous_client, client):
    bad_json = {"content": "{not json", "headers": {"Content-Type": "application/json"}}
    assert anonymous_client.post("/api/organizations", **bad_json).status_code == 401
    assert anonymous_client.get("/api/no-such-thing").status_code == 401
    assert anonymous_client.get("/api/deals/not-a-number").status_code == 401
    assert client.post("/api/organizations", **bad_json).status_code == 422
    assert client.get("/api/no-such-thing").status_code == 404


def test_me_is_the_person_in_the_token(client, sam_client):
    assert client.get("/api/me").json() == {
        "id": DANA.id,
        "name": "Dana Ortiz",
        "email": "dana@accountable.example",
        "initials": "DO",
    }
    assert sam_client.get("/api/me").json()["initials"] == "SL"


# The local stand-in


@pytest.mark.parametrize("email", ["dana@accountable.example", "sam@accountable.example", " Sam@Accountable.example "])
def test_the_stand_in_signs_in_dana_and_sam(anonymous_client, email):
    response = anonymous_client.post("/api/local-sign-in", json={"email": email, "password": "accountable"})
    assert response.status_code == 200
    token = response.json()["access_token"]
    me = anonymous_client.get("/api/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me["email"] == email.strip().lower()


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("dana@accountable.example", "wrong"),
        ("dana@accountable.example", ""),
        ("someone@accountable.example", "accountable"),
        ("", "accountable"),
    ],
)
def test_the_stand_in_refuses_anything_else(anonymous_client, email, password):
    response = anonymous_client.post("/api/local-sign-in", json={"email": email, "password": password})
    assert (response.status_code, response.json()) == (400, {"detail": "That email and password don't match."})


def test_local_sign_in_doesnt_exist_in_supabase_mode(supabase_app, supabase_tokens):
    with signed_in(supabase_app, supabase_tokens.token()) as client:
        response = client.post("/api/local-sign-in", json={"email": DANA.email, "password": "accountable"})
    assert response.status_code == 404


def test_the_stand_ins_key_is_kept_so_a_restart_keeps_you_signed_in(tmp_path):
    path = tmp_path / "key.pem"
    token = LocalSignIn(load_or_make_key(path)).token_for(DANA)
    restarted = LocalSignIn(load_or_make_key(path))
    assert restarted.checker().claims(token)["sub"] == DANA.id
