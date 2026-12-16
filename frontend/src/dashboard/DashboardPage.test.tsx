import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { DashboardPage } from "./DashboardPage";
import type { Dashboard } from "./queries";

const dashboard: Dashboard = {
  today: "2026-12-16",
  open: {
    value: 300_000,
    count: 3,
    late_count: 1,
    expected: 90_000,
    by_stage: [
      { stage: "New", count: 1, value: 100_000, expected: 10_000 },
      { stage: "Qualified", count: 0, value: 0, expected: 0 },
      { stage: "Proposal", count: 2, value: 200_000, expected: 80_000 },
      { stage: "Negotiation", count: 0, value: 0, expected: 0 },
    ],
  },
  won: { revenue: 120_000, count: 4, lost_count: 1, win_rate: 80 },
  months: Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, "0")}-01`,
    revenue: 10_000,
    won: 1,
    lost: 0,
  })),
  funnel: [
    { stage: "New", count: 7, value: 420_000, share: null },
    { stage: "Qualified", count: 6, value: 320_000, share: 76 },
    { stage: "Proposal", count: 6, value: 320_000, share: 100 },
    { stage: "Negotiation", count: 4, value: 120_000, share: 38 },
    { stage: "Won", count: 4, value: 120_000, share: 100 },
  ],
  follow_ups: { overdue: [], today: [], upcoming: [] },
  recent: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(response: Dashboard | (() => { status: number; body?: unknown })) {
  mockApi({ "GET /api/dashboard": response, "GET /api/organizations": [], "GET /api/contacts": [] });
  renderWithClient(
    <MemoryRouter>
      <DashboardPage />
    </MemoryRouter>,
  );
}

test("the dashboard shows today's date and every panel once it has loaded", async () => {
  setup(dashboard);
  expect(screen.getByText("Loading…")).toBeInTheDocument();
  expect(await screen.findByText("16.12.2026")).toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Headline figures" })).toBeInTheDocument();
  for (const title of [
    "Revenue won",
    "Pipeline funnel",
    "Deals won and lost",
    "Open pipeline by stage",
    "Follow-ups",
    "Recent activity",
  ]) {
    expect(screen.getByRole("heading", { name: title })).toBeInTheDocument();
  }
});

test("a dashboard that can't load says so", async () => {
  setup(() => ({ status: 500, body: { detail: "Server error." } }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the dashboard.");
});

test("New deal opens the deal form, and Cancel closes it", async () => {
  setup(dashboard);
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(screen.getByRole("dialog", { name: "New deal" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
