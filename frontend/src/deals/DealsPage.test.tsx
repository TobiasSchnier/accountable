import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter, useParams } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { DealsPage } from "./DealsPage";
import type { Deal } from "./queries";

const base: Deal = {
  id: 1,
  name: "Fleet tablets",
  organization_id: 1,
  organization_name: "Acme",
  contact_id: 10,
  contact_name: "Ada Acme",
  stage: "Proposal",
  value: 50_000,
  probability: 40,
  close_date: "2027-02-01",
  position: 0,
  is_late: false,
  expected_revenue: 20_000,
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
};

const deals: Deal[] = [
  base,
  {
    ...base,
    id: 2,
    name: "Bakery ovens",
    organization_id: 2,
    organization_name: "Northwind",
    contact_id: null,
    contact_name: null,
    stage: "New",
    value: 8_000,
    probability: 10,
    close_date: null,
  },
  {
    ...base,
    id: 3,
    name: "Cloud backup",
    organization_name: "Acme",
    contact_name: "Bob Acme",
    contact_id: 11,
    stage: "Negotiation",
    value: 120_000,
    probability: 60,
    close_date: "2026-11-20",
    is_late: true,
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function DealStub() {
  return <p>Deal page {useParams().id}</p>;
}

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi({ "GET /api/deals": deals, ...routes });
  const router = createMemoryRouter(
    [
      { path: "/deals", Component: DealsPage },
      { path: "/deals/:id", Component: DealStub },
    ],
    { initialEntries: ["/deals"] },
  );
  renderWithClient(
    <>
      <RouterProvider router={router} />
      <Toasts />
    </>,
  );
  return { calls };
}

const dealNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

test("lists every deal by name, with its organization, contact, stage, value, probability and close date", async () => {
  setup();
  expect(await screen.findByRole("link", { name: "Fleet tablets" })).toBeInTheDocument();
  expect(dealNames()).toEqual(["Bakery ovens", "Cloud backup", "Fleet tablets"]);
  const row = screen.getByRole("link", { name: "Fleet tablets" }).closest("tr")!;
  expect(within(row).getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
  expect(within(row).getByRole("link", { name: "Ada Acme" })).toHaveAttribute("href", "/contacts/10");
  expect(row).toHaveTextContent("Proposal");
  expect(row).toHaveTextContent("€50,000");
  expect(row).toHaveTextContent("40%");
  expect(row).toHaveTextContent("01.02.2027");
  expect(screen.getByText("3 deals")).toBeInTheDocument();
});

test("a deal without a main contact or close date says so", async () => {
  setup();
  const row = (await screen.findByRole("link", { name: "Bakery ovens" })).closest("tr")!;
  expect(within(row).getByText("None")).toBeInTheDocument();
  expect(within(row).getByText("No close date")).toBeInTheDocument();
});

test("a late deal's close date carries a Late badge", async () => {
  setup();
  const late = (await screen.findByRole("link", { name: "Cloud backup" })).closest("tr")!;
  expect(within(late).getByText("Late")).toBeInTheDocument();
  const onTime = screen.getByRole("link", { name: "Fleet tablets" }).closest("tr")!;
  expect(within(onTime).queryByText("Late")).not.toBeInTheDocument();
});

test("search matches the organization and the main contact", async () => {
  setup();
  await screen.findByRole("link", { name: "Fleet tablets" });
  const search = screen.getByRole("searchbox", { name: "Search deals" });
  await userEvent.type(search, "northwind");
  expect(dealNames()).toEqual(["Bakery ovens"]);
  expect(screen.getByText("1 of 3 deals")).toBeInTheDocument();
  await userEvent.clear(search);
  await userEvent.type(search, "bob");
  expect(dealNames()).toEqual(["Cloud backup"]);
});

test("sorting by stage follows the pipeline order, and by value from small to large", async () => {
  setup();
  await screen.findByRole("link", { name: "Fleet tablets" });
  await userEvent.click(screen.getByRole("button", { name: "Stage" }));
  expect(dealNames()).toEqual(["Bakery ovens", "Fleet tablets", "Cloud backup"]);
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(dealNames()).toEqual(["Bakery ovens", "Fleet tablets", "Cloud backup"]);
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(dealNames()).toEqual(["Cloud backup", "Fleet tablets", "Bakery ovens"]);
  await userEvent.click(screen.getByRole("button", { name: "Probability" }));
  expect(dealNames()).toEqual(["Bakery ovens", "Fleet tablets", "Cloud backup"]);
  await userEvent.click(screen.getByRole("button", { name: "Close date" }));
  expect(dealNames()).toEqual(["Cloud backup", "Fleet tablets", "Bakery ovens"]);
});

test("clicking a row opens the deal", async () => {
  setup();
  const row = (await screen.findByRole("link", { name: "Cloud backup" })).closest("tr")!;
  await userEvent.click(within(row).getByText("€120,000"));
  expect(await screen.findByText("Deal page 3")).toBeInTheDocument();
});

test("New deal opens an empty deal form", async () => {
  setup({ "GET /api/organizations": [], "GET /api/contacts": [] });
  await screen.findByRole("link", { name: "Fleet tablets" });
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  const form = screen.getByRole("dialog", { name: "New deal" });
  expect(within(form).getByLabelText("Name")).toHaveValue("");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("Edit opens the form filled in with the deal", async () => {
  setup({ "GET /api/organizations": [], "GET /api/contacts": [] });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Cloud backup" }));
  const form = screen.getByRole("dialog", { name: "Edit deal" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Cloud backup");
});

test("deleting a deal asks first, then removes it", async () => {
  const { calls } = setup({
    "GET /api/deals/2/delete-preview": { activities: 0 },
    "DELETE /api/deals/2": () => ({ status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete Bakery ovens" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Bakery ovens?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Delete Bakery ovens" }));
  const again = screen.getByRole("alertdialog", { name: "Delete Bakery ovens?" });
  await waitFor(() => expect(within(again).getByRole("button", { name: "Delete deal" })).toBeEnabled());
  await userEvent.click(within(again).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/deals/2")).toBe(true);
});

test("an empty list offers to add the first deal", async () => {
  setup({ "GET /api/deals": [] });
  expect(await screen.findByText("There are no deals yet.")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "New deal" })).toHaveLength(2);
});

test("says so when the deals can't be loaded", async () => {
  setup({ "GET /api/deals": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the deals.");
});
