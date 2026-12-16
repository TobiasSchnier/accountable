import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { DeleteDeal } from "./DeleteDeal";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("says so when it can't check what's linked, and doesn't delete", async () => {
  mockApi({ "GET /api/deals/5/delete-preview": () => ({ status: 500, body: { detail: "Server error." } }) });
  renderWithClient(<DeleteDeal deal={{ id: 5, name: "Fleet tablets" }} onCancel={vi.fn()} onDeleted={vi.fn()} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't check what's linked");
  expect(screen.getByRole("button", { name: "Delete deal" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
});

test("gives the count once it has checked", async () => {
  mockApi({ "GET /api/deals/5/delete-preview": { activities: 3 } });
  renderWithClient(<DeleteDeal deal={{ id: 5, name: "Fleet tablets" }} onCancel={vi.fn()} onDeleted={vi.fn()} />);
  expect(await screen.findByText(/Its 3 activities/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete deal" })).toBeEnabled();
});

test("says nothing else will go when the deal has no activities", async () => {
  mockApi({ "GET /api/deals/5/delete-preview": { activities: 0 } });
  renderWithClient(<DeleteDeal deal={{ id: 5, name: "Fleet tablets" }} onCancel={vi.fn()} onDeleted={vi.fn()} />);
  expect(screen.getByText("Checking what's linked…")).toBeInTheDocument();
  expect(await screen.findByText("This can't be undone.")).toBeInTheDocument();
});

test("confirming deletes the deal and says so", async () => {
  const calls = mockApi({
    "GET /api/deals/5/delete-preview": { activities: 1 },
    "DELETE /api/deals/5": () => ({ status: 204 }),
  });
  const onDeleted = vi.fn();
  renderWithClient(
    <>
      <DeleteDeal deal={{ id: 5, name: "Fleet tablets" }} onCancel={vi.fn()} onDeleted={onDeleted} />
      <Toasts />
    </>,
  );
  expect(await screen.findByText(/Its 1 activity,/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
  expect(onDeleted).toHaveBeenCalled();
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/deals/5")).toBe(true);
});

test("a failed delete keeps the dialog open and says so", async () => {
  mockApi({
    "GET /api/deals/5/delete-preview": { activities: 0 },
    "DELETE /api/deals/5": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  const onDeleted = vi.fn();
  renderWithClient(
    <>
      <DeleteDeal deal={{ id: 5, name: "Fleet tablets" }} onCancel={vi.fn()} onDeleted={onDeleted} />
      <Toasts />
    </>,
  );
  await screen.findByText("This can't be undone.");
  await userEvent.click(screen.getByRole("button", { name: "Delete deal" }));
  expect(await screen.findByText("Couldn't delete the deal. Try again.")).toBeInTheDocument();
  expect(onDeleted).not.toHaveBeenCalled();
  expect(screen.getByRole("alertdialog", { name: "Delete Fleet tablets?" })).toBeInTheDocument();
});
