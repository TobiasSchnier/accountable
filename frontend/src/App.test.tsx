import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { router } from "./App";
import { DANA, mockApi, renderWithSession } from "./test-utils";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("an unknown address shows the not-found page, and the sidebar leads to every section", async () => {
  mockApi({ "GET /api/me": DANA, "GET /api/deals": [] });
  await act(() => router.navigate("/no-such-page"));
  renderWithSession(<RouterProvider router={router} />);

  expect(await screen.findByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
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

test.each(["/", "/deals/5", "/no-such-page"])(
  "signed out, %s shows the sign-in screen with no sidebar",
  async (path) => {
    const calls = mockApi({});
    await act(() => router.navigate(path));
    renderWithSession(<RouterProvider router={router} />, { signedIn: false });
    expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Sections" })).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
    expect(calls).toEqual([]);
  },
);

test("signing in shows the page at the address asked for", async () => {
  mockApi({
    "POST /api/local-sign-in": { access_token: "dana-token" },
    "GET /api/me": DANA,
    "GET /api/deals": [],
  });
  await act(() => router.navigate("/deals"));
  renderWithSession(<RouterProvider router={router} />, { signedIn: false });
  await userEvent.type(await screen.findByLabelText("Email"), "dana@accountable.example");
  await userEvent.type(screen.getByLabelText("Password"), "accountable{Enter}");
  expect(await screen.findByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
  expect(screen.getByText("DO")).toBeInTheDocument();
});

test("when the session ends mid-use, the sign-in screen shows at the same address", async () => {
  mockApi({
    "GET /api/me": DANA,
    "GET /api/deals/5": () => ({ status: 401, body: { detail: "Sign in to continue." } }),
  });
  await act(() => router.navigate("/deals/5"));
  renderWithSession(<RouterProvider router={router} />);
  expect(await screen.findByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/deals/5");
});

test("when who is signed in can't be loaded, the page says so", async () => {
  mockApi({ "GET /api/me": () => ({ status: 500, body: {} }) });
  await act(() => router.navigate("/"));
  renderWithSession(<RouterProvider router={router} />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the page.");
});
