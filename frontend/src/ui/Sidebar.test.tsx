import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import { Sidebar } from "./Sidebar";

afterEach(() => {
  vi.useRealTimers();
});

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Sidebar />
    </MemoryRouter>,
  );
  return within(screen.getByRole("navigation", { name: "Sections" }));
}

test("it lists the five sections in order", () => {
  const nav = renderAt("/");
  expect(nav.getAllByRole("link").map((link) => link.textContent)).toEqual([
    "Dashboard",
    "Organizations",
    "Contacts",
    "Deals",
    "Pipeline",
  ]);
  expect(nav.getByRole("link", { name: "Deals" })).toHaveAttribute("href", "/deals");
});

test("on the dashboard only Dashboard is current", () => {
  const nav = renderAt("/");
  expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  expect(nav.getByRole("link", { name: "Deals" })).not.toHaveAttribute("aria-current");
});

test("on a record page its section is current, not the dashboard", () => {
  const nav = renderAt("/contacts/12");
  expect(nav.getByRole("link", { name: "Contacts" })).toHaveAttribute("aria-current", "page");
  expect(nav.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
});

test("it shows the wordmark, the tagline and today's date day first", () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 13, 9, 0));
  renderAt("/");
  expect(screen.getByText("Accountable")).toBeInTheDocument();
  expect(screen.getByText("Sales, accounted for.")).toBeInTheDocument();
  expect(screen.getByText("13.12.2026")).toBeInTheDocument();
});

test("it shows the Dark mode switch below today's date", () => {
  renderAt("/");
  const today = screen.getByText("Today");
  const toggle = screen.getByRole("switch", { name: "Dark mode" });
  expect(today.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
