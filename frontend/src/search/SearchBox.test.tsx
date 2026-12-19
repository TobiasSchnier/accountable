import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, vi } from "vitest";
import { mockApi } from "../test-utils";
import type { SearchResults } from "./queries";
import { SearchBox } from "./SearchBox";

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const none = { results: [], total: 0 };
const found: SearchResults = {
  organizations: { results: [{ id: 1, name: "Acme Corp", industry: null, match: { start: 0, end: 4 } }], total: 1 },
  contacts: none,
  deals: {
    results: [
      {
        id: 21,
        name: "Acme rollout",
        organization_name: "Acme Corp",
        stage: "New",
        value: 1000,
        match: { start: 0, end: 4 },
      },
    ],
    total: 1,
  },
};

function setup(routes: Record<string, unknown> = { "GET /api/search?q=acme": found }) {
  const calls = mockApi(routes);
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <>
            <SearchBox />
            <button type="button">Elsewhere</button>
          </>
        ),
      },
    ],
    { initialEntries: ["/"] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  return { calls, router, user };
}

const box = () => screen.getByRole("combobox", { name: "Search organizations, contacts and deals" });

async function typeAndWait(user: ReturnType<typeof userEvent.setup>, text: string) {
  await user.type(box(), text);
  await act(() => vi.advanceTimersByTimeAsync(200));
}

test("it shows the placeholder and the shortcut", () => {
  setup();
  expect(box()).toHaveAttribute("placeholder", "Search organizations, contacts and deals");
  expect(screen.getByText(/Ctrl K|⌘K/)).toBeInTheDocument();
});

test.each([{ ctrlKey: true }, { metaKey: true }])("Ctrl+K or Cmd+K puts the cursor in it", async (modifier) => {
  setup();
  const event = new KeyboardEvent("keydown", { key: "k", bubbles: true, cancelable: true, ...modifier });
  act(() => {
    document.body.dispatchEvent(event);
  });
  expect(box()).toHaveFocus();
  expect(event.defaultPrevented).toBe(true);
});

test("it searches once typing pauses, and shows the results with the match bolded", async () => {
  const { calls, user } = setup();
  await typeAndWait(user, "acme");
  expect(calls.map((c) => c.path)).toEqual(["/api/search?q=acme"]);
  expect(await screen.findByRole("listbox", { name: "Search results" })).toBeInTheDocument();
  expect(screen.getByRole("option", { name: /^Acme Corp/ }).querySelector("strong")).toHaveTextContent("Acme");
  expect(box()).toHaveAttribute("aria-expanded", "true");
});

test("when nothing matches, the panel says so", async () => {
  const { user } = setup({ "GET /api/search?q=acme": { organizations: none, contacts: none, deals: none } });
  await typeAndWait(user, "acme");
  expect(await screen.findByText('Nothing matches "acme".')).toBeInTheDocument();
});

test("the arrow keys and Enter open a record and clear the box", async () => {
  const { router, user } = setup();
  await typeAndWait(user, "acme");
  await screen.findByRole("listbox");
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("option", { name: /Acme rollout/ })).toHaveAttribute("aria-selected", "true");
  // Down wraps round to the first, and Up comes back.
  await user.keyboard("{ArrowDown}{ArrowUp}");
  expect(screen.getByRole("option", { name: /Acme rollout/ })).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/deals/21");
  expect(box()).toHaveValue("");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("a click opens a record", async () => {
  const { router, user } = setup();
  await typeAndWait(user, "acme");
  await user.click(await screen.findByRole("option", { name: /^Acme Corp/ }));
  expect(router.state.location.pathname).toBe("/organizations/1");
});

test("Esc closes the panel, and typing opens it again", async () => {
  const { user } = setup({ "GET /api/search?q=acme": found, "GET /api/search?q=acmeX": found });
  await typeAndWait(user, "acme");
  await screen.findByRole("listbox");
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  expect(box()).toHaveValue("acme");
  await typeAndWait(user, "X");
  expect(await screen.findByRole("listbox")).toBeInTheDocument();
});

test("a click outside closes the panel", async () => {
  const { user } = setup();
  await typeAndWait(user, "acme");
  await screen.findByRole("listbox");
  await user.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});

test("spaces alone search for nothing", async () => {
  const { calls, user } = setup();
  await typeAndWait(user, "   ");
  expect(calls).toEqual([]);
  expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
});
