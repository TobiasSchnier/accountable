def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_health_needs_a_token(anonymous_client):
    assert anonymous_client.get("/api/health").status_code == 401
