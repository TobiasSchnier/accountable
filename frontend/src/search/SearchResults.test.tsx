import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Highlighted, SearchResults } from "./SearchResults";
import type { SearchResults as Results } from "./queries";

const none = { results: [], total: 0 };

const results: Results = {
  organizations: {
    results: [{ id: 1, name: "Acme Corp", industry: "Retail", match: { start: 0, end: 4 } }],
    total: 1,
  },
  contacts: {
    results: [
      { id: 7, name: "Ada Acme", organization_name: "Acme Corp", status: "Customer", match: { start: 4, end: 8 } },
    ],
    total: 8,
  },
  deals: {
    results: [
      {
        id: 21,
        name: "Acme rollout",
        organization_name: "Acme Corp",
        stage: "Proposal",
        value: 48_200,
        match: { start: 0, end: 4 },
      },
    ],
    total: 2,
  },
};

function setup(shown: Results, text = "acme") {
  const onOpen = vi.fn();
  render(<SearchResults id="r" text={text} results={shown} active={1} onHover={() => {}} onOpen={onOpen} />);
  return onOpen;
}

test("results show in three groups, in order, each row with what it shows", () => {
  setup(results);
  const groups = screen.getAllByRole("group");
  expect(groups.map((g) => g.getAttribute("aria-labelledby") && within(g).getAllByText(/./)[0].textContent)).toEqual([
    "Organizations",
    "Contacts",
    "Deals",
  ]);
  expect(within(groups[0]).getByRole("option")).toHaveTextContent("Acme CorpRetail");
  expect(within(groups[1]).getByRole("option")).toHaveTextContent("Ada AcmeAcme CorpCustomer");
  expect(within(groups[2]).getByRole("option")).toHaveTextContent("Acme rolloutAcme CorpProposal€48,200");
});

test("a contact with no organization says so beside the status", () => {
  const loner = {
    id: 8,
    name: "Ada Alone",
    organization_name: null,
    status: "Lead" as const,
    match: { start: 0, end: 3 },
  };
  setup({ ...results, contacts: { results: [loner], total: 1 } });
  expect(within(screen.getAllByRole("group")[1]).getByRole("option")).toHaveTextContent("Ada AloneNo organizationLead");
});

test("a group says how many more match, and a group with none is left out", () => {
  setup({ ...results, organizations: none });
  expect(screen.getAllByRole("group")).toHaveLength(2);
  expect(screen.getByText("and 7 more contacts")).toBeInTheDocument();
  expect(screen.getByText("and 1 more deal")).toBeInTheDocument();
});

test("the row under the arrow keys is marked selected", () => {
  setup(results);
  const options = screen.getAllByRole("option");
  expect(options.map((o) => o.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
});

test("a click opens the record", async () => {
  const onOpen = setup(results);
  await userEvent.click(screen.getByRole("option", { name: /Acme rollout/ }));
  expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ to: "/deals/21" }));
});

test("when nothing matches, it says so", () => {
  setup({ organizations: none, contacts: none, deals: none }, "  zzz ");
  expect(screen.getByText('Nothing matches "zzz".')).toBeInTheDocument();
});

test("the matching part of the name is bolded, counting characters as the backend does", () => {
  const { container } = render(<Highlighted name="Große Straße" match={{ start: 6, end: 12 }} />);
  expect(container.querySelector("strong")).toHaveTextContent("Straße");
  expect(container).toHaveTextContent("Große Straße");
  const { container: emoji } = render(<Highlighted name="🚚 Freight" match={{ start: 2, end: 9 }} />);
  expect(emoji.querySelector("strong")).toHaveTextContent("Freight");
});
