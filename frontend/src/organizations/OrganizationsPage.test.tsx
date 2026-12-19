import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { OrganizationsPage } from "./OrganizationsPage";
import type { OrganizationListItem } from "./queries";

function makeOrganization(id: number, name: string, extra: Partial<OrganizationListItem> = {}): OrganizationListItem {
  return {
    id,
    name,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    created_at: "2026-12-01T10:00:00",
    created_by: null,
    updated_at: "2026-12-01T10:00:00",
    updated_by: null,
    ...extra,
  };
}

const organizations = [
  makeOrganization(2, "Northwind Traders", {
    website: "https://northwind.example",
    industry: "Retail",
    contact_count: 4,
    open_deal_count: 2,
    open_value: 12_500,
  }),
  makeOrganization(1, "Acme", { industry: "Manufacturing", open_value: 90_000 }),
  makeOrganization(3, "Blue Sky Health", { website: "http://bluesky.example", industry: "Healthcare" }),
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(routes: Record<string, unknown> = { "GET /api/organizations": organizations }) {
  const calls = mockApi({ "GET /api/industries": [], ...routes });
  const router = createMemoryRouter(
    [
      { path: "/organizations", element: <OrganizationsPage /> },
      { path: "/organizations/:id", element: <p>Organization record</p> },
    ],
    { initialEntries: ["/organizations"] },
  );
  renderWithClient(<RouterProvider router={router} />);
  return { calls, router };
}

const column = (index: number) =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[index].textContent);

test("lists organizations by name with their counts and open value", async () => {
  setup();
  await screen.findByText("Acme");
  expect(column(0)).toEqual(["Acme", "Blue Sky Health", "Northwind Traders"]);
  const northwind = screen.getByText("Northwind Traders").closest("tr")!;
  expect(northwind).toHaveTextContent("Retail");
  expect(northwind).toHaveTextContent("€12,500");
  expect(within(northwind).getAllByRole("cell")[3]).toHaveTextContent("4");
  expect(within(northwind).getAllByRole("cell")[4]).toHaveTextContent("2");
  expect(screen.getByRole("link", { name: "Northwind Traders" })).toHaveAttribute("href", "/organizations/2");
  expect(screen.getByText("3 organizations")).toBeInTheDocument();
});

test("shows websites as links without the scheme", async () => {
  setup();
  const link = await screen.findByRole("link", { name: "northwind.example" });
  expect(link).toHaveAttribute("href", "https://northwind.example");
  expect(link).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("link", { name: "bluesky.example" })).toHaveAttribute("href", "http://bluesky.example");
});

test("search looks at the website too", async () => {
  setup();
  await screen.findByText("Acme");
  await userEvent.type(screen.getByRole("searchbox", { name: "Search organizations" }), "bluesky");
  expect(column(0)).toEqual(["Blue Sky Health"]);
  await userEvent.clear(screen.getByRole("searchbox", { name: "Search organizations" }));
  await userEvent.type(screen.getByRole("searchbox", { name: "Search organizations" }), "zzz");
  expect(screen.getByText('No organizations match "zzz".')).toBeInTheDocument();
});

test("sorting by open value orders by the amount", async () => {
  setup();
  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: "Open value" }));
  expect(column(0)).toEqual(["Blue Sky Health", "Northwind Traders", "Acme"]);
});

test("with no organizations at all it offers to add one", async () => {
  setup({ "GET /api/organizations": [] });
  expect(await screen.findByText("There are no organizations yet.")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "New organization" })).toHaveLength(2);
});

test("says so when the organizations can't be loaded", async () => {
  setup({ "GET /api/organizations": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the organizations.");
});

test("clicking a row opens the organization", async () => {
  const { router } = setup();
  await userEvent.click(await screen.findByText("Manufacturing"));
  expect(await screen.findByText("Organization record")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/organizations/1");
});

test("new organization opens an empty form", async () => {
  setup();
  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: "New organization" }));
  const form = screen.getByRole("dialog", { name: "New organization" });
  expect(within(form).getByLabelText("Name")).toHaveValue("");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the edit button opens the organization in the form", async () => {
  setup();
  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: "Edit Northwind Traders" }));
  const form = screen.getByRole("dialog", { name: "Edit organization" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Northwind Traders");
});

test("the delete button asks first, and closes once deleted", async () => {
  const { calls } = setup({
    "GET /api/organizations": organizations,
    "GET /api/organizations/1/delete-preview": { contacts: 0, deals: 0, activities: 0 },
    "DELETE /api/organizations/1": () => ({ status: 204 }),
  });
  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Acme?" });
  await within(dialog).findByText("This can't be undone.");
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete organization" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/organizations/1")).toBe(true);
});

test("cancelling the delete keeps the organization", async () => {
  setup({
    "GET /api/organizations": organizations,
    "GET /api/organizations/1/delete-preview": { contacts: 0, deals: 0, activities: 0 },
  });
  await screen.findByText("Acme");
  await userEvent.click(screen.getByRole("button", { name: "Delete Acme" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByText("Acme")).toBeInTheDocument();
});
