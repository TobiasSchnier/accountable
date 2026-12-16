import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { DeleteContact } from "./DeleteContact";

const contact = { id: 7, name: "Ada Lovelace" };
const PREVIEW = "GET /api/contacts/7/delete-preview";

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  const onCancel = vi.fn();
  const onDeleted = vi.fn();
  renderWithClient(
    <>
      <DeleteContact contact={contact} onCancel={onCancel} onDeleted={onDeleted} />
      <Toasts />
    </>,
  );
  return { calls, onCancel, onDeleted };
}

test("asks by name and waits for the check before deleting is allowed", async () => {
  setup({ [PREVIEW]: { activities: 0, deals: 0 } });
  expect(screen.getByRole("heading", { name: "Delete Ada Lovelace?" })).toBeInTheDocument();
  expect(screen.getByText("Checking what's linked…")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete contact" })).toBeDisabled();
  expect(await screen.findByText("This can't be undone.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete contact" })).toBeEnabled();
});

test("says so when it can't check what's linked, and doesn't delete", async () => {
  setup({ [PREVIEW]: () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't check what's linked");
  expect(screen.getByRole("button", { name: "Delete contact" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
});

test("says their activities go and the deals they lead stay", async () => {
  setup({ [PREVIEW]: { activities: 3, deals: 2 } });
  expect(await screen.findByText("Their 3 activities and follow-ups will be deleted.")).toBeInTheDocument();
  expect(
    screen.getByText("The 2 deals they lead will be kept without a main contact, along with the deals' activities."),
  ).toBeInTheDocument();
  expect(screen.queryByText("This can't be undone.")).not.toBeInTheDocument();
});

test("uses the singular for one activity and one deal", async () => {
  setup({ [PREVIEW]: { activities: 1, deals: 1 } });
  expect(await screen.findByText("Their 1 activity and follow-ups will be deleted.")).toBeInTheDocument();
  expect(screen.getByText(/^The 1 deal they lead will be kept/)).toBeInTheDocument();
});

test("deleting confirms with a message and closes", async () => {
  const { calls, onDeleted } = setup({
    [PREVIEW]: { activities: 0, deals: 0 },
    "DELETE /api/contacts/7": () => ({ status: 204 }),
  });
  await screen.findByText("This can't be undone.");
  await userEvent.click(screen.getByRole("button", { name: "Delete contact" }));
  expect(await screen.findByText("Contact deleted.")).toBeInTheDocument();
  expect(onDeleted).toHaveBeenCalled();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/contacts/7")).toBe(true);
});

test("a failed delete says so and keeps the dialog open", async () => {
  const { onDeleted } = setup({
    [PREVIEW]: { activities: 0, deals: 0 },
    "DELETE /api/contacts/7": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  await screen.findByText("This can't be undone.");
  await userEvent.click(screen.getByRole("button", { name: "Delete contact" }));
  expect(await screen.findByText("Couldn't delete the contact. Try again.")).toBeInTheDocument();
  expect(onDeleted).not.toHaveBeenCalled();
});

test("cancel closes without deleting", async () => {
  const { calls, onCancel } = setup({ [PREVIEW]: { activities: 0, deals: 0 } });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
  await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(false));
});
