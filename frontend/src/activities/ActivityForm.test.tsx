import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { format } from "date-fns";
import { mockApi, renderWithClient } from "../test-utils";
import { ActivityForm } from "./ActivityForm";
import type { TimelineEntry } from "./queries";

const call: TimelineEntry = {
  id: 7,
  type: "call",
  contact_id: 10,
  deal_id: null,
  contact_name: "Ada Acme",
  deal_name: null,
  description: "Talked through the offer",
  occurred_at: "2026-12-10T09:30:00",
  follow_up_date: "2026-12-20",
  done: false,
  from_stage: null,
  to_stage: null,
  created_at: "2026-12-10T09:30:00",
  created_by: null,
  updated_at: "2026-12-10T09:30:00",
  updated_by: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(props: Partial<Parameters<typeof ActivityForm>[0]> = {}, routes = {}) {
  // The time list of the date picker watches its own height, which jsdom can't measure.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const calls = mockApi(routes);
  const onClose = vi.fn();
  renderWithClient(<ActivityForm target={{ contactId: 10 }} onClose={onClose} {...props} />);
  return { calls, onClose };
}

const sent = (calls: ReturnType<typeof mockApi>, method: string) => calls.find((c) => c.method === method);

test("a new note starts now, and its type can be switched to a call or an email", async () => {
  setup();
  expect(screen.getByRole("heading", { name: "Log note" })).toBeInTheDocument();
  expect(screen.getByRole("radio", { name: "Note" })).toBeChecked();
  expect(screen.getByLabelText("Description")).toHaveAttribute("placeholder", "What happened?");
  expect(screen.getByLabelText("When")).toHaveDisplayValue(new RegExp(`^${format(new Date(), "dd\\.MM\\.yyyy")} `));

  await userEvent.click(screen.getByRole("radio", { name: "Call" }));
  expect(screen.getByRole("heading", { name: "Log call" })).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveAttribute("placeholder", "What was agreed?");

  await userEvent.click(screen.getByRole("radio", { name: "Email" }));
  expect(screen.getByRole("heading", { name: "Log email" })).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveAttribute("placeholder", "What was sent or received?");
});

test("a description and a time are required, and nothing is sent without them", async () => {
  const { calls, onClose } = setup();
  await userEvent.clear(screen.getByLabelText("When"));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByLabelText("Description")).toHaveAccessibleDescription("Required.");
  expect(screen.getByLabelText("When")).toHaveAccessibleDescription("Required.");
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(calls).toEqual([]);
  expect(onClose).not.toHaveBeenCalled();
});

test("logging an email with a follow-up on a contact saves it there and closes the form", async () => {
  const { calls, onClose } = setup(
    { type: "email" },
    { "POST /api/activities": () => ({ status: 201, body: { ...call, type: "email" } }) },
  );
  expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Description"), "Sent the price list");
  await userEvent.type(screen.getByLabelText("Follow-up date", { exact: false }), "20.01.2027");
  expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent(calls, "POST")?.body).toMatchObject({
    type: "email",
    description: "Sent the price list",
    follow_up_date: "2027-01-20",
    done: false,
    contact_id: 10,
    deal_id: null,
  });
});

test("an activity logged on a deal belongs to the deal", async () => {
  const { calls, onClose } = setup(
    { target: { dealId: 5 } },
    { "POST /api/activities": () => ({ status: 201, body: call }) },
  );
  await userEvent.type(screen.getByLabelText("Description"), "Kick-off");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent(calls, "POST")?.body).toMatchObject({ contact_id: null, deal_id: 5, follow_up_date: null });
});

test("editing an activity with a follow-up can mark the follow-up done", async () => {
  const { calls, onClose } = setup(
    { activity: call },
    { "PUT /api/activities/7": () => ({ status: 200, body: call }) },
  );
  expect(screen.getByRole("heading", { name: "Edit call" })).toBeInTheDocument();
  expect(screen.getByLabelText("Description")).toHaveValue("Talked through the offer");
  expect(screen.getByLabelText("Follow-up date", { exact: false })).toHaveValue("20.12.2026");
  const done = screen.getByRole("checkbox", { name: "Follow-up done" });
  expect(done).not.toBeChecked();
  await userEvent.click(done);
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent(calls, "PUT")?.body).toMatchObject({ type: "call", follow_up_date: "2026-12-20", done: true });
});

test("clearing the follow-up date of a done follow-up saves it as not done", async () => {
  const { calls, onClose } = setup(
    { activity: { ...call, done: true } },
    { "PUT /api/activities/7": () => ({ status: 200, body: call }) },
  );
  expect(screen.getByRole("checkbox", { name: "Follow-up done" })).toBeChecked();
  await userEvent.clear(screen.getByLabelText("Follow-up date", { exact: false }));
  expect(screen.queryByRole("checkbox", { name: "Follow-up done" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(sent(calls, "PUT")?.body).toMatchObject({ follow_up_date: null, done: false });
});

test("a failed save keeps the form open and says so", async () => {
  const { onClose } = setup(
    { activity: call },
    { "PUT /api/activities/7": () => ({ status: 500, body: { detail: "Server error." } }) },
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the call. Try again.");
  expect(onClose).not.toHaveBeenCalled();
});
