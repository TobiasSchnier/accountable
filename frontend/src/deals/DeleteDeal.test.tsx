import { screen } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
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
