import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { DealPage } from "./DealPage";
import type { Deal } from "./queries";

const deal: Deal = {
  id: 5,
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

const timeline = [
  {
    id: 2,
    type: "stage_change",
    contact_id: null,
    deal_id: 5,
    contact_name: null,
    deal_name: "Fleet tablets",
    description: "",
    occurred_at: "2026-12-10T09:30:00",
    follow_up_date: null,
    done: false,
    from_stage: "Qualified",
    to_stage: "Proposal",
    created_at: "2026-12-10T09:30:00",
    created_by: null,
    updated_at: "2026-12-10T09:30:00",
    updated_by: null,
  },
  {
    id: 1,
    type: "call",
    contact_id: 10,
    deal_id: 5,
    contact_name: "Ada Acme",
    deal_name: "Fleet tablets",
    description: "Talked through the rollout",
    occurred_at: "2026-12-05T14:00:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: "2026-12-05T14:00:00",
    created_by: null,
    updated_at: "2026-12-05T14:00:00",
    updated_by: null,
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(shown: Deal | (() => { status: number; body?: unknown }) = deal, routes: Record<string, unknown> = {}) {
  const calls = mockApi({ "GET /api/deals/5": shown, "GET /api/deals/5/timeline": timeline, ...routes });
  const router = createMemoryRouter(
    [
      { path: "/deals/:id", Component: DealPage },
      { path: "/deals", element: <p>All deals</p> },
    ],
    { initialEntries: ["/deals/5"] },
  );
  renderWithClient(
    <>
      <RouterProvider router={router} />
      <Toasts />
    </>,
  );
  return { calls };
}

/** The value next to a label in the details panel. */
const detail = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling as HTMLElement;

test("shows the deal's details, with links to its organization and main contact", async () => {
  setup();
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Fleet tablets Proposal");
  expect(detail("Name")).toHaveTextContent("Fleet tablets");
  expect(within(detail("Organization")).getByRole("link", { name: "Acme" })).toHaveAttribute(
    "href",
    "/organizations/1",
  );
  expect(within(detail("Main contact")).getByRole("link", { name: "Ada Acme" })).toHaveAttribute(
    "href",
    "/contacts/10",
  );
  expect(detail("Stage")).toHaveTextContent("Proposal");
  expect(detail("Value")).toHaveTextContent("€50,000");
  expect(detail("Probability")).toHaveTextContent("40%");
  expect(detail("Expected revenue")).toHaveTextContent("€20,000");
  expect(detail("Expected close date")).toHaveTextContent("01.02.2027");
  expect(screen.queryByText("Late")).not.toBeInTheDocument();
});

test("shows the deal's timeline, with its stage changes", async () => {
  setup();
  expect(await screen.findByText("Talked through the rollout")).toBeInTheDocument();
  expect(screen.getByText(/Moved from/)).toHaveTextContent("Moved from Qualified to Proposal");
  expect(screen.getByText("2 entries")).toBeInTheDocument();
});

test("a late deal is flagged Late in the header and beside its close date", async () => {
  setup({ ...deal, close_date: "2026-11-01", is_late: true });
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Late");
  expect(detail("Expected close date")).toHaveTextContent("01.11.2026Late");
});

test("a closed deal shows its close date as such, and a missing main contact says so", async () => {
  setup({ ...deal, stage: "Won", probability: 100, contact_id: null, contact_name: null, close_date: "2026-11-03" });
  await screen.findByRole("heading", { level: 1 });
  expect(screen.queryByText("Expected close date")).not.toBeInTheDocument();
  expect(detail("Close date")).toHaveTextContent("03.11.2026");
  expect(detail("Main contact")).toHaveTextContent("No main contact");
});

test("an open deal without a close date says so", async () => {
  setup({ ...deal, close_date: null });
  await screen.findByRole("heading", { level: 1 });
  expect(detail("Expected close date")).toHaveTextContent("No close date");
});

test("a deal that doesn't exist says so", async () => {
  setup(() => ({ status: 404, body: { detail: "Not found." } }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This deal doesn't exist.");
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Deal");
});

test("a deal that can't be loaded says so", async () => {
  setup(() => ({ status: 500, body: { detail: "Server error." } }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the deal.");
});

test("Edit opens the deal's form, and Cancel closes it", async () => {
  setup(deal, { "GET /api/organizations": [], "GET /api/contacts": [] });
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = screen.getByRole("dialog", { name: "Edit deal" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Fleet tablets");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("deleting the deal goes back to the deals list", async () => {
  const { calls } = setup(deal, {
    "GET /api/deals/5/delete-preview": { activities: 2 },
    "DELETE /api/deals/5": () => ({ status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete deal" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Fleet tablets?" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Delete deal" }));
  const again = screen.getByRole("alertdialog", { name: "Delete Fleet tablets?" });
  await waitFor(() => expect(within(again).getByRole("button", { name: "Delete deal" })).toBeEnabled());
  await userEvent.click(within(again).getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("All deals")).toBeInTheDocument();
  expect(screen.getByText("Deal deleted.")).toBeInTheDocument();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/deals/5")).toBe(true);
});

test("shows who added the deal, and no Last changed before its first change", async () => {
  setup({ ...deal, created_by: { id: "dana", name: "Dana Ortiz", initials: "DO" } });
  await screen.findByRole("heading", { level: 1 });
  expect(detail("Added")).toHaveTextContent("Dana Ortiz · 01.12.2026");
  expect(screen.queryByText("Last changed", { selector: "dt" })).not.toBeInTheDocument();
});
