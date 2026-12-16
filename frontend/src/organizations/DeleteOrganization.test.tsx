import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { DeleteOrganization } from "./DeleteOrganization";

const organization = { id: 3, name: "Northwind Traders" };
const PREVIEW = "GET /api/organizations/3/delete-preview";

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(routes: Record<string, unknown>) {
  const calls = mockApi(routes);
  const onCancel = vi.fn();
  const onDeleted = vi.fn();
  renderWithClient(
    <>
      <DeleteOrganization organization={organization} onCancel={onCancel} onDeleted={onDeleted} />
      <Toasts />
    </>,
  );
  return { calls, onCancel, onDeleted };
}

test("says what happens to its contacts, deals and activities", async () => {
  setup({ [PREVIEW]: { contacts: 4, deals: 3, activities: 17 } });
  expect(screen.getByRole("heading", { name: "Delete Northwind Traders?" })).toBeInTheDocument();
  expect(await screen.findByText("Its 4 contacts will be kept without an organization.")).toBeInTheDocument();
  expect(screen.getByText("Its 3 deals and their 17 activities will be deleted.")).toBeInTheDocument();
  expect(screen.queryByText("This can't be undone.")).not.toBeInTheDocument();
});

test("uses the singular for one contact, one deal and one activity", async () => {
  setup({ [PREVIEW]: { contacts: 1, deals: 1, activities: 1 } });
  expect(await screen.findByText("Its 1 contact will be kept without an organization.")).toBeInTheDocument();
  expect(screen.getByText("Its 1 deal and their 1 activity will be deleted.")).toBeInTheDocument();
});

test("leaves out activities when its deals have none", async () => {
  setup({ [PREVIEW]: { contacts: 0, deals: 2, activities: 0 } });
  expect(await screen.findByText("Its 2 deals will be deleted.")).toBeInTheDocument();
  expect(screen.queryByText(/kept without an organization/)).not.toBeInTheDocument();
});

test("just asks when nothing is linked", async () => {
  setup({ [PREVIEW]: { contacts: 0, deals: 0, activities: 0 } });
  expect(screen.getByText("Checking what's linked…")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  expect(await screen.findByText("This can't be undone.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeEnabled();
});

test("says so when it can't check what's linked, and doesn't delete", async () => {
  setup({ [PREVIEW]: () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't check what's linked");
  expect(screen.getByRole("button", { name: "Delete organization" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
});

test("deleting confirms with a message and closes", async () => {
  const { calls, onDeleted } = setup({
    [PREVIEW]: { contacts: 0, deals: 0, activities: 0 },
    "DELETE /api/organizations/3": () => ({ status: 204 }),
  });
  await screen.findByText("This can't be undone.");
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(await screen.findByText("Organization deleted.")).toBeInTheDocument();
  expect(onDeleted).toHaveBeenCalled();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/organizations/3")).toBe(true);
});

test("a failed delete says so and keeps the dialog open", async () => {
  const { onDeleted } = setup({
    [PREVIEW]: { contacts: 0, deals: 0, activities: 0 },
    "DELETE /api/organizations/3": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  await screen.findByText("This can't be undone.");
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(await screen.findByText("Couldn't delete the organization. Try again.")).toBeInTheDocument();
  expect(onDeleted).not.toHaveBeenCalled();
});

test("cancel closes without deleting", async () => {
  const { calls, onCancel } = setup({ [PREVIEW]: { contacts: 0, deals: 0, activities: 0 } });
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalled();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
});
