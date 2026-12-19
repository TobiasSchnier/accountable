import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { OrganizationPage } from "./OrganizationPage";
import type { OrganizationDetail } from "./queries";

const organization: OrganizationDetail = {
  id: 3,
  name: "Northwind Traders",
  website: "https://northwind.example",
  industry: "Retail",
  notes: "Met at the trade fair.",
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
  contacts: [
    { id: 7, name: "Ada Lovelace", job_title: "CTO", status: "Customer" },
    { id: 8, name: "Bob Brown", job_title: null, status: "Lead" },
  ],
  deals: [
    {
      id: 21,
      name: "Fleet tablets",
      stage: "Negotiation",
      value: 50_000,
      probability: 60,
      close_date: "2027-02-01",
      is_late: false,
    },
  ],
};

const empty: OrganizationDetail = {
  ...organization,
  id: 4,
  name: "Quiet Co",
  website: null,
  industry: null,
  notes: null,
  contacts: [],
  deals: [],
};

const organizationsList = [
  { id: 3, name: "Northwind Traders", contact_count: 2, open_deal_count: 1, open_value: 50_000 },
  { id: 4, name: "Quiet Co", contact_count: 0, open_deal_count: 0, open_value: 0 },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(id: number, routes: Record<string, unknown>) {
  const calls = mockApi({
    "GET /api/organizations": organizationsList,
    "GET /api/contacts": [],
    "GET /api/industries": [],
    ...routes,
  });
  const router = createMemoryRouter(
    [
      { path: "/organizations/:id", element: <OrganizationPage /> },
      { path: "/organizations", element: <p>All organizations</p> },
    ],
    { initialEntries: [`/organizations/${id}`] },
  );
  renderWithClient(<RouterProvider router={router} />);
  return { calls, router };
}

const panel = (title: string) => screen.getByRole("heading", { name: title }).closest("section")!;
const detail = (label: string) => within(panel("Details")).getByText(label).nextElementSibling!;

test("shows the organization's details, with its website as a link", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  expect(await screen.findByRole("heading", { name: "Northwind Traders" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Organizations" })).toHaveAttribute("href", "/organizations");
  expect(screen.getByText(/· Retail/)).toBeInTheDocument();
  const website = within(panel("Details")).getByRole("link", { name: "northwind.example" });
  expect(website).toHaveAttribute("href", "https://northwind.example");
  expect(website).toHaveAttribute("target", "_blank");
  expect(detail("Notes")).toHaveTextContent("Met at the trade fair.");
});

test("lists its contacts and deals, each linking to its record", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  const ada = await screen.findByRole("link", { name: /Ada Lovelace/ });
  expect(ada).toHaveAttribute("href", "/contacts/7");
  expect(ada).toHaveTextContent("CTO");
  expect(ada).toHaveTextContent("Customer");
  expect(screen.getByRole("link", { name: /Bob Brown/ })).toHaveTextContent("Lead");
  const deal = screen.getByRole("link", { name: /Fleet tablets/ });
  expect(deal).toHaveAttribute("href", "/deals/21");
  expect(deal).toHaveTextContent("Negotiation");
  expect(deal).toHaveTextContent("€50,000");
  expect(deal).toHaveTextContent("01.02.2027");
});

test("an organization with nothing linked says so", async () => {
  setup(4, { "GET /api/organizations/4": empty });
  await screen.findByRole("heading", { name: "Quiet Co" });
  expect(screen.getByText("No contacts at this organization yet.")).toBeInTheDocument();
  expect(screen.getByText("No deals with this organization yet.")).toBeInTheDocument();
  expect(detail("Website")).toHaveTextContent("Not set");
  expect(detail("Industry")).toHaveTextContent("Not set");
});

test("says so when the organization doesn't exist", async () => {
  setup(99, { "GET /api/organizations/99": () => ({ status: 404, body: { detail: "Not found." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("This organization doesn't exist.");
  expect(screen.getByRole("heading", { name: "Organization" })).toBeInTheDocument();
});

test("says so when the organization can't be loaded", async () => {
  setup(3, { "GET /api/organizations/3": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the organization.");
});

test("add contact opens a new contact at this organization", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  await userEvent.click(await screen.findByRole("button", { name: "Add contact" }));
  const form = screen.getByRole("dialog", { name: "New contact" });
  await waitFor(() => expect(within(form).getByLabelText("Organization", { exact: false })).toHaveValue("3"));
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("add deal opens a new deal at this organization", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  const form = screen.getByRole("dialog", { name: "New deal" });
  await waitFor(() => expect(within(form).getByLabelText("Organization")).toHaveValue("3"));
});

test("edit opens the form with the organization filled in", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = screen.getByRole("dialog", { name: "Edit organization" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Northwind Traders");
});

test("deleting the organization goes back to the organizations list", async () => {
  const { router } = setup(3, {
    "GET /api/organizations/3": organization,
    "GET /api/organizations/3/delete-preview": { contacts: 2, deals: 1, activities: 5 },
    "DELETE /api/organizations/3": () => ({ status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete organization" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Northwind Traders?" });
  await within(dialog).findByText("Its 2 contacts will be kept without an organization.");
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete organization" }));
  expect(await screen.findByText("All organizations")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/organizations");
});

test("cancelling the delete stays on the organization", async () => {
  setup(3, {
    "GET /api/organizations/3": organization,
    "GET /api/organizations/3/delete-preview": { contacts: 0, deals: 0, activities: 0 },
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete organization" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { name: "Northwind Traders" })).toBeInTheDocument();
});

const dana = { id: "dana", name: "Dana Ortiz", initials: "DO" };
const sam = { id: "sam", name: "Sam Lee", initials: "SL" };

test("shows who added it, and no Last changed before its first change", async () => {
  setup(3, { "GET /api/organizations/3": { ...organization, created_by: dana } });
  await screen.findByRole("heading", { name: "Northwind Traders" });
  expect(detail("Added")).toHaveTextContent("Dana Ortiz · 01.12.2026");
  expect(within(panel("Details")).queryByText("Last changed")).not.toBeInTheDocument();
});

test("shows who last changed it once it has been changed", async () => {
  setup(4, {
    "GET /api/organizations/4": { ...empty, created_by: dana, updated_by: sam, updated_at: "2026-12-15T09:00:00" },
  });
  await screen.findByRole("heading", { name: "Quiet Co" });
  expect(detail("Last changed")).toHaveTextContent("Sam Lee · 15.12.2026");
});

test("sample data shows Sample data as who added it", async () => {
  setup(3, { "GET /api/organizations/3": organization });
  await screen.findByRole("heading", { name: "Northwind Traders" });
  expect(detail("Added")).toHaveTextContent("Sample data · 01.12.2026");
});
