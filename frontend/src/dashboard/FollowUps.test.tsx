import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import type { TimelineEntry } from "../activities/queries";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { FollowUps } from "./FollowUps";
import type { Dashboard } from "./queries";

function followUp(overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    id: 1,
    type: "call",
    contact_id: 10,
    deal_id: null,
    contact_name: "Ada Acme",
    deal_name: null,
    description: "Call Ada back",
    occurred_at: "2026-12-01T09:00:00",
    follow_up_date: "2026-12-16",
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: "2026-12-01T09:00:00",
    created_by: null,
    updated_at: "2026-12-01T09:00:00",
    updated_by: null,
    ...overrides,
  };
}

const none: Dashboard["follow_ups"] = { overdue: [], today: [], upcoming: [] };

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(followUps: Dashboard["follow_ups"], routes = {}) {
  const calls = mockApi(routes);
  renderWithClient(
    <MemoryRouter>
      <FollowUps followUps={followUps} />
      <Toasts />
    </MemoryRouter>,
  );
  return calls;
}

/** The newest toast: earlier tests' toasts may still be on screen, as they are in the app. */
async function expectToast(text: string) {
  await waitFor(() => expect(screen.getByText(text, { selector: "[role=status] > div:last-child" })).toBeVisible());
}

test("follow-ups come in overdue, today and upcoming groups, with the overdue count in the heading", () => {
  setup({
    overdue: [followUp({ id: 1, description: "Send the contract", follow_up_date: "2026-12-02" })],
    today: [followUp({ id: 2, description: "Call Ada back" })],
    upcoming: [
      followUp({ id: 3, description: "Check in on the trial", follow_up_date: "2027-01-05" }),
      followUp({ id: 4, description: "Book the demo", follow_up_date: "2027-01-08" }),
    ],
  });
  expect(screen.getByText("1 overdue")).toBeInTheDocument();
  expect(screen.getByText(/to do/)).toHaveTextContent("1 overdue · 4 to do");

  const overdue = screen.getByRole("region", { name: "Overdue" });
  expect(within(overdue).getByRole("heading")).toHaveTextContent("Overdue · 1");
  expect(within(overdue).getByText("Send the contract")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Today" })).getByText("Call Ada back")).toBeInTheDocument();
  const upcoming = screen.getByRole("region", { name: "Upcoming" });
  expect(within(upcoming).getByRole("heading")).toHaveTextContent("Upcoming · 2");
  expect(
    within(upcoming)
      .getAllByRole("listitem")
      .map((row) => row.textContent),
  ).toEqual([expect.stringContaining("Check in on the trial"), expect.stringContaining("Book the demo")]);
});

test("with nothing overdue, the heading only counts what's to do and empty groups are left out", () => {
  setup({ ...none, upcoming: [followUp({ follow_up_date: "2027-01-05" })] });
  expect(screen.getByText(/to do/)).toHaveTextContent(/^1 to do$/);
  expect(screen.queryByRole("region", { name: "Overdue" })).not.toBeInTheDocument();
  expect(screen.queryByRole("region", { name: "Today" })).not.toBeInTheDocument();
});

test("with no follow-ups, the panel explains where they come from", () => {
  setup(none);
  expect(screen.getByText(/Nothing to follow up/)).toBeInTheDocument();
  expect(screen.getByText(/to do/)).toHaveTextContent("0 to do");
});

test("each row shows its date as day and month and links to its deal or contact", () => {
  setup({
    ...none,
    upcoming: [
      followUp({
        id: 1,
        description: "Deal follow-up",
        deal_id: 5,
        deal_name: "Fleet tablets",
        follow_up_date: "2027-01-05",
      }),
      followUp({ id: 2, description: "Contact follow-up", follow_up_date: "2027-02-14" }),
      followUp({ id: 3, description: "Loose follow-up", contact_id: null, contact_name: null }),
    ],
  });
  const [onDeal, onContact, loose] = screen.getAllByRole("listitem");
  expect(within(onDeal).getByLabelText("05.01.2027")).toHaveTextContent("05Jan");
  expect(within(onDeal).getByRole("link", { name: "Fleet tablets" })).toHaveAttribute("href", "/deals/5");
  expect(within(onContact).getByLabelText("14.02.2027")).toHaveTextContent("14Feb");
  expect(within(onContact).getByRole("link", { name: "Ada Acme" })).toHaveAttribute("href", "/contacts/10");
  expect(within(loose).queryByRole("link")).not.toBeInTheDocument();
});

test("a follow-up can be marked done from the dashboard", async () => {
  const calls = setup(
    { ...none, today: [followUp({ id: 7 })] },
    { "PATCH /api/activities/7": () => ({ status: 200, body: followUp({ id: 7, done: true }) }) },
  );
  const tick = screen.getByRole("checkbox", { name: "Mark done: Call Ada back" });
  expect(tick).not.toBeChecked();
  await userEvent.click(tick);
  await expectToast("Follow-up marked done.");
  expect(calls.find((c) => c.method === "PATCH")).toMatchObject({ path: "/api/activities/7", body: { done: true } });
});

test("a follow-up that can't be marked done says so", async () => {
  setup(
    { ...none, overdue: [followUp({ id: 7, follow_up_date: "2026-12-02" })] },
    { "PATCH /api/activities/7": () => ({ status: 500, body: { detail: "Server error." } }) },
  );
  await userEvent.click(screen.getByRole("checkbox", { name: "Mark done: Call Ada back" }));
  await expectToast("Couldn't mark the follow-up done. Try again.");
});
