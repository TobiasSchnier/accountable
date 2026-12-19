"""GET /api/search: part of a name in any case, the same on SQLite and Postgres (concern 21), in the spec's order."""

import pytest

from backend.crm.search import find


def search(client, text: str) -> dict:
    response = client.get("/api/search", params={"q": text})
    assert response.status_code == 200
    return response.json()


def names(results: dict, kind: str) -> list[str]:
    return [hit["name"] for hit in results[kind]["results"]]


def test_it_finds_part_of_a_name_in_any_case_across_the_three_kinds(client, make):
    organization = make.organization(name="Northwind Traders", industry="Retail")
    make.contact(name="Ada Northcott", organization_id=organization["id"], status="Customer")
    make.deal(organization["id"], name="Fleet for NORTHWIND", value=12000, stage="Proposal")
    make.organization(name="Southwind")

    results = search(client, "nOrTh")
    assert names(results, "organizations") == ["Northwind Traders"]
    assert results["organizations"]["results"][0]["industry"] == "Retail"
    contact = results["contacts"]["results"][0]
    assert (contact["name"], contact["organization_name"], contact["status"]) == (
        "Ada Northcott",
        "Northwind Traders",
        "Customer",
    )
    deal = results["deals"]["results"][0]
    assert (deal["name"], deal["organization_name"], deal["stage"], deal["value"]) == (
        "Fleet for NORTHWIND",
        "Northwind Traders",
        "Proposal",
        12000,
    )


def test_only_names_are_searched(client, make):
    make.organization(name="Halden", industry="Northern logistics", notes="north")
    make.contact(name="Mara", job_title="North lead", email="north@halden.example")
    assert search(client, "north")["organizations"]["total"] == 0
    assert search(client, "north")["contacts"]["total"] == 0


@pytest.mark.parametrize(
    ("name", "text"),
    [("Müller GmbH", "müller"), ("Müller GmbH", "MÜLLER"), ("Émile Dubois", "émile"), ("Straße Bau", "STRASSE")],
)
def test_accented_letters_and_folded_letters_match(client, make, name, text):
    make.organization(name=name)
    assert names(search(client, text), "organizations") == [name]


def test_percent_and_underscore_match_only_themselves(client, make):
    make.organization(name="100% Organic")
    make.organization(name="snake_case Ltd")
    make.organization(name="Plain Name")
    assert names(search(client, "%"), "organizations") == ["100% Organic"]
    assert names(search(client, "_"), "organizations") == ["snake_case Ltd"]
    assert names(search(client, "e_c"), "organizations") == ["snake_case Ltd"]


def test_names_that_start_with_the_text_come_first_then_the_rest_alphabetically(client, make):
    for name in ["The Acme Group", "acme labs", "Zeta Acme", "Acme Corp", "Bacme"]:
        make.organization(name=name)
    assert names(search(client, "acme"), "organizations") == [
        "Acme Corp",
        "acme labs",
        "Bacme",
        "The Acme Group",
        "Zeta Acme",
    ]


def test_each_kind_returns_its_first_five_and_how_many_match(client, make):
    organization = make.organization(name="Org")
    for n in range(8):
        make.contact(name=f"Person {n}", organization_id=organization["id"])
    results = search(client, "person")
    assert names(results, "contacts") == [f"Person {n}" for n in range(5)]
    assert results["contacts"]["total"] == 8
    assert (results["organizations"]["total"], results["deals"]["total"]) == (0, 0)


@pytest.mark.parametrize("text", ["", "   "])
def test_an_empty_search_returns_nothing(client, make, text):
    make.organization(name="Anything")
    results = search(client, text)
    assert all(results[kind] == {"results": [], "total": 0} for kind in ("organizations", "contacts", "deals"))


def test_spaces_at_either_end_are_ignored(client, make):
    make.organization(name="Halden Logistics")
    assert names(search(client, "  logis  "), "organizations") == ["Halden Logistics"]


def test_a_contact_without_an_organization_is_found(client, make):
    make.contact(name="Solo Trader")
    assert search(client, "solo")["contacts"]["results"][0]["organization_name"] is None


@pytest.mark.parametrize(
    ("name", "text", "span"),
    [
        ("Northwind", "wind", (5, 9)),
        ("Müller GmbH", "müller", (0, 6)),
        ("Große Straße", "strasse", (6, 12)),
        ("Große Straße", "ss", (3, 4)),
        ("Große Straße", "s", (3, 4)),
        ("ﬁne ﬁsh", "fis", (4, 6)),
    ],
)
def test_the_match_span_is_in_the_original_name_even_when_folding_changes_the_length(name, text, span):
    match = find(name, text.casefold())
    assert match is not None
    assert (match.start, match.end) == span


def test_the_span_comes_back_from_the_api(client, make):
    make.organization(name="Große Straße")
    hit = search(client, "STRASSE")["organizations"]["results"][0]
    assert hit["name"][hit["match"]["start"] : hit["match"]["end"]] == "Straße"
