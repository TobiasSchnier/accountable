import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import { addDays, format, subDays } from "date-fns";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { Timeline } from "./Timeline";
import type { Target, TimelineEntry } from "./queries";

const isoDay = (date: Date) => format(date, "yyyy-MM-dd");
const shownDay = (date: Date) => format(date, "dd.MM.yyyy");
const nextWeek = addDays(new Date(), 7);
const lastWeek = subDays(new Date(), 7);

function entry(overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    id: 1,
    type: "note",
    contact_id: 10,
    deal_id: null,
    contact_name: "Ada Acme",
    deal_name: null,
    description: "Met at the trade fair",
    occurred_at: "2026-12-10T09:30:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: "2026-12-10T09:30:00",
    created_by: null,
    updated_at: "2026-12-10T09:30:00",
    updated_by: null,
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(target: Target, entries: TimelineEntry[] | (() => { status: number; body?: unknown }), routes = {}) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const path = target.contactId !== undefined ? `contacts/${target.contactId}` : `deals/${target.dealId}`;
  const calls = mockApi({ [`GET /api/${path}/timeline`]: entries, ...routes });
  renderWithClient(
    <MemoryRouter>
      <Timeline {...target} />
      <Toasts />
    </MemoryRouter>,
  );
  return calls;
}

/** The newest toast: earlier tests' toasts may still be on screen, as they are in the app. */
async function expectToast(text: string) {
  await waitFor(() => expect(screen.getByText(text, { selector: "[role=status] > div:last-child" })).toBeVisible());
}

async function followUpLine() {
  return within(await screen.findByRole("listitem")).getByText(/^Follow-up/);
}

async function openMenu(type: string, item: string) {
  await userEvent.click(await screen.findByRole("button", { name: `Actions for this ${type}` }));
  await userEvent.click(screen.getByRole("menuitem", { name: item }));
}

test("each entry shows its type, description and date and time, with the count above", async () => {
  setup({ dealId: 5 }, [
    entry({ id: 2, type: "call", description: "Agreed on a trial", occurred_at: "2026-12-12T14:05:00" }),
    entry({ id: 1, type: "email", description: "Sent the offer", occurred_at: "2026-12-11T08:00:00" }),
  ]);
  const items = await screen.findAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(items[0]).toHaveTextContent("Call");
  expect(items[0]).toHaveTextContent("Agreed on a trial");
  expect(items[0]).toHaveTextContent("12.12.2026 14:05");
  expect(items[1]).toHaveTextContent("Email");
  expect(items[1]).toHaveTextContent("Sent the offer");
  expect(screen.getByText("2 entries")).toBeInTheDocument();
});

test("a timeline with one entry counts it as one entry", async () => {
  setup({ dealId: 5 }, [entry({})]);
  expect(await screen.findByText("1 entry")).toBeInTheDocument();
});

test("an empty timeline says nothing is logged yet", async () => {
  setup({ dealId: 5 }, []);
  expect(await screen.findByText("Nothing logged yet.")).toBeInTheDocument();
  expect(screen.getByText("0 entries")).toBeInTheDocument();
});

test("a timeline that can't load says so", async () => {
  setup({ dealId: 5 }, () => ({ status: 500, body: { detail: "Server error." } }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the timeline.");
});

test("a stage change reads as a move between two stages, with no actions", async () => {
  setup({ dealId: 5 }, [
    entry({ type: "stage_change", description: "", from_stage: "Proposal", to_stage: "Negotiation" }),
  ]);
  const item = await screen.findByRole("listitem");
  expect(item).toHaveTextContent("Moved from Proposal to Negotiation");
  expect(within(item).queryByRole("button")).not.toBeInTheDocument();
});

test("on a contact's timeline, entries from a deal link to that deal", async () => {
  setup({ contactId: 10 }, [
    entry({ id: 2, deal_id: 5, deal_name: "Fleet tablets", description: "Demo booked" }),
    entry({ id: 1, type: "stage_change", deal_id: 5, deal_name: "Fleet tablets", from_stage: "New", to_stage: "Won" }),
    entry({ id: 3, description: "Own note" }),
  ]);
  const links = await screen.findAllByRole("link", { name: "Fleet tablets" });
  expect(links).toHaveLength(2);
  links.forEach((link) => expect(link).toHaveAttribute("href", "/deals/5"));
});

test("on a deal's timeline, entries don't link back to the deal", async () => {
  setup({ dealId: 5 }, [entry({ deal_id: 5, deal_name: "Fleet tablets" })]);
  await screen.findByText("Met at the trade fair");
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});

test("logging a call adds it to the deal and closes the form", async () => {
  const calls = setup({ dealId: 5 }, [], {
    "POST /api/activities": () => ({ status: 201, body: entry({ type: "call" }) }),
  });
  await userEvent.click(screen.getByRole("button", { name: "Log call" }));
  const form = screen.getByRole("dialog", { name: "Log call" });
  await userEvent.type(within(form).getByLabelText("Description"), "Agreed on a trial");
  await userEvent.click(within(form).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
    type: "call",
    description: "Agreed on a trial",
    deal_id: 5,
  });
  await expectToast("Call saved.");
});

test("the log buttons open a form for a note and for an email", async () => {
  setup({ dealId: 5 }, []);
  await userEvent.click(screen.getByRole("button", { name: "Log note" }));
  expect(screen.getByRole("dialog", { name: "Log note" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await userEvent.click(screen.getByRole("button", { name: "Log email" }));
  expect(screen.getByRole("dialog", { name: "Log email" })).toBeInTheDocument();
});

test("an entry can be edited from its menu", async () => {
  const calls = setup({ dealId: 5 }, [entry({ id: 3, type: "email", description: "Sent the offer" })], {
    "PUT /api/activities/3": () => ({ status: 200, body: entry({ id: 3 }) }),
  });
  await openMenu("email", "Edit");
  const form = screen.getByRole("dialog", { name: "Edit email" });
  const description = within(form).getByLabelText("Description");
  expect(description).toHaveValue("Sent the offer");
  await userEvent.type(description, " and the terms");
  await userEvent.click(within(form).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({
    type: "email",
    description: "Sent the offer and the terms",
  });
});

test.each([
  ["note", "Note deleted."],
  ["call", "Call deleted."],
  ["email", "Email deleted."],
] as const)("deleting a %s asks first, then deletes it", async (type, message) => {
  const calls = setup({ dealId: 5 }, [entry({ id: 4, type, description: "Quick word" })], {
    "DELETE /api/activities/4": () => ({ status: 204 }),
  });
  await openMenu(type, "Delete");
  const dialog = screen.getByRole("alertdialog", { name: `Delete this ${type}?` });
  expect(dialog).toHaveTextContent('"Quick word" will be deleted.');
  await userEvent.click(within(dialog).getByRole("button", { name: `Delete ${type}` }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.filter((c) => c.method === "DELETE").map((c) => c.path)).toEqual(["/api/activities/4"]);
  await expectToast(message);
});

test("deleting an activity with a follow-up warns that the follow-up goes too", async () => {
  setup({ dealId: 5 }, [entry({ description: "Call back", follow_up_date: isoDay(nextWeek) })]);
  await openMenu("note", "Delete");
  expect(screen.getByRole("alertdialog")).toHaveTextContent('"Call back" will be deleted, along with its follow-up.');
});

test("cancelling a delete keeps the entry", async () => {
  const calls = setup({ dealId: 5 }, [entry({})]);
  await openMenu("note", "Delete");
  await userEvent.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByText("Met at the trade fair")).toBeInTheDocument();
  expect(calls.filter((c) => c.method === "DELETE")).toEqual([]);
});

test("a delete that fails says so", async () => {
  setup({ dealId: 5 }, [entry({ id: 4 })], {
    "DELETE /api/activities/4": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  await openMenu("note", "Delete");
  await userEvent.click(screen.getByRole("button", { name: "Delete note" }));
  await expectToast("Couldn't delete the activity. Try again.");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("an open follow-up can be marked done", async () => {
  const calls = setup({ dealId: 5 }, [entry({ id: 6, follow_up_date: isoDay(nextWeek) })], {
    "PATCH /api/activities/6": () => ({ status: 200, body: entry({ id: 6, done: true }) }),
  });
  const tick = await screen.findByRole("checkbox", { name: `Mark follow-up due ${shownDay(nextWeek)} done` });
  expect(tick).not.toBeChecked();
  expect(await followUpLine()).toHaveTextContent(new RegExp(`^Follow-up ${shownDay(nextWeek)}$`));
  await userEvent.click(tick);
  await expectToast("Follow-up marked done.");
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ done: true });
});

test("a done follow-up shows as done and can be opened again", async () => {
  const calls = setup({ dealId: 5 }, [entry({ id: 6, follow_up_date: isoDay(lastWeek), done: true })], {
    "PATCH /api/activities/6": () => ({ status: 200, body: entry({ id: 6 }) }),
  });
  const tick = await screen.findByRole("checkbox", {
    name: `Follow-up due ${shownDay(lastWeek)} is done. Mark not done`,
  });
  expect(tick).toBeChecked();
  expect(await followUpLine()).toHaveTextContent(`Follow-up ${shownDay(lastWeek)} · done`);
  await userEvent.click(tick);
  await expectToast("Follow-up is open again.");
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ done: false });
});

test("a follow-up dated before today shows as overdue", async () => {
  setup({ dealId: 5 }, [entry({ follow_up_date: isoDay(lastWeek) })]);
  expect(await followUpLine()).toHaveTextContent(`Follow-up ${shownDay(lastWeek)} · overdue`);
});

test("a follow-up that can't be updated says so", async () => {
  setup({ dealId: 5 }, [entry({ id: 6, follow_up_date: isoDay(nextWeek) })], {
    "PATCH /api/activities/6": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  await userEvent.click(await screen.findByRole("checkbox", { name: /Mark follow-up due/ }));
  await expectToast("Couldn't update the follow-up. Try again.");
});

test("each entry, stage changes too, shows who added it after the date and time", async () => {
  const sam = { id: "sam", name: "Sam Lee", initials: "SL" };
  setup({ dealId: 5 }, [
    entry({ id: 2, created_by: sam, occurred_at: "2026-12-12T14:05:00" }),
    entry({ id: 1, type: "stage_change", description: "", from_stage: "New", to_stage: "Qualified", created_by: sam }),
    entry({ id: 3, description: "From the sample data" }),
  ]);
  const items = await screen.findAllByRole("listitem");
  expect(items[0]).toHaveTextContent("12.12.2026 14:05 · Sam Lee");
  expect(items[1]).toHaveTextContent("10.12.2026 09:30 · Sam Lee");
  expect(items[2]).toHaveTextContent("10.12.2026 09:30 · Sample data");
});
