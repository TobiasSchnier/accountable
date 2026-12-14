"""Moving cards within and between columns (spec section 3, rule 5)."""

import pytest


@pytest.fixture
def board(make):
    """Four cards in Proposal (p0..p3) and three in Negotiation (n0..n2), as id lists by stage."""
    org = make.organization()
    return {
        "Proposal": [make.deal(org["id"], stage="Proposal", name=f"p{i}")["id"] for i in range(4)],
        "Negotiation": [make.deal(org["id"], stage="Negotiation", name=f"n{i}")["id"] for i in range(3)],
    }


def column(client, stage):
    deals = [d for d in client.get("/api/deals").json() if d["stage"] == stage]
    deals.sort(key=lambda d: d["position"])
    assert [d["position"] for d in deals] == list(range(len(deals))), "positions are 0 to n-1"
    return [d["id"] for d in deals]


def move(client, deal_id, stage, index):
    response = client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "index": index})
    assert response.status_code == 200, response.text
    return response.json()


def test_move_down_within_a_column(client, board):
    p = board["Proposal"]
    result = move(client, p[0], "Proposal", 2)
    expected = [p[1], p[2], p[0], p[3]]
    assert column(client, "Proposal") == expected
    assert result["column"] == expected


def test_move_up_within_a_column(client, board):
    p = board["Proposal"]
    move(client, p[3], "Proposal", 1)
    assert column(client, "Proposal") == [p[0], p[3], p[1], p[2]]


def test_move_to_the_same_place_changes_nothing(client, board):
    p = board["Proposal"]
    move(client, p[1], "Proposal", 1)
    assert column(client, "Proposal") == p


@pytest.mark.parametrize("index, where", [(0, "top"), (1, "middle"), (3, "end"), (99, "end")])
def test_move_to_another_column(client, board, index, where):
    p, n = board["Proposal"], board["Negotiation"]
    result = move(client, p[1], "Negotiation", index)
    expected = list(n)
    expected.insert(min(index, len(n)), p[1])
    assert column(client, "Negotiation") == expected
    assert column(client, "Proposal") == [p[0], p[2], p[3]], "the column it left keeps its order"
    assert result["column"] == expected
    assert result["deal"]["stage"] == "Negotiation"
    assert result["deal"]["position"] == expected.index(p[1])


def test_other_columns_are_untouched(client, board, make):
    other = make.deal(stage="New")
    move(client, board["Proposal"][0], "Negotiation", 0)
    assert column(client, "New") == [other["id"]]


def test_move_validates_its_input(client, board):
    deal_id = board["Proposal"][0]
    assert client.post(f"/api/deals/{deal_id}/move", json={"stage": "Done", "index": 0}).status_code == 422
    assert client.post(f"/api/deals/{deal_id}/move", json={"stage": "New", "index": -1}).status_code == 422
    assert client.post("/api/deals/999/move", json={"stage": "New", "index": 0}).status_code == 404


def test_editing_the_stage_puts_the_card_at_the_bottom(client, board):
    p, n = board["Proposal"], board["Negotiation"]
    deal = client.get(f"/api/deals/{p[0]}").json()
    client.put(f"/api/deals/{p[0]}", json={**deal, "stage": "Negotiation"})
    assert column(client, "Negotiation") == [*n, p[0]]
    assert column(client, "Proposal") == p[1:]
