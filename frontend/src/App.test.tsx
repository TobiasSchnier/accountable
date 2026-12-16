import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { router } from "./App";
import { mockApi, renderWithClient } from "./test-utils";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an unknown address shows the not-found page, and the sidebar leads to every section", async () => {
  mockApi({ "GET /api/deals": [] });
  await act(() => router.navigate("/no-such-page"));
  renderWithClient(<RouterProvider router={router} />);

  expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
  const sections = within(screen.getByRole("navigation", { name: "Sections" }));
  expect(sections.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);

  await userEvent.click(sections.getByRole("link", { name: "Deals" }));
  expect(await screen.findByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
  expect(await screen.findByText("There are no deals yet.")).toBeInTheDocument();
});
