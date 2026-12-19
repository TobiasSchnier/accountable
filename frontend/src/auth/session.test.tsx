import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { api } from "../api";
import { DANA, fakeAuthClient, mockApi, renderWithSession } from "../test-utils";
import { useSession } from "./session";

afterEach(() => {
  vi.unstubAllGlobals();
});

function Who() {
  const { status, person, signOut } = useSession();
  return (
    <div>
      <p>Status: {status}</p>
      <p>Person: {person?.name ?? "nobody"}</p>
      <button type="button" onClick={() => void signOut()}>
        Sign out
      </button>
    </div>
  );
}

test("signed in, the session loads who it is from /api/me", async () => {
  mockApi({ "GET /api/me": DANA });
  renderWithSession(<Who />);
  expect(await screen.findByText("Status: signedIn")).toBeInTheDocument();
  expect(screen.getByText("Person: Dana Ortiz")).toBeInTheDocument();
});

test("without a token the session is signed out and asks nothing", async () => {
  const calls = mockApi({ "GET /api/me": DANA });
  renderWithSession(<Who />, { signedIn: false });
  expect(await screen.findByText("Status: signedOut")).toBeInTheDocument();
  expect(calls).toEqual([]);
});

test("signing out forgets every record the browser has loaded", async () => {
  mockApi({ "GET /api/me": DANA });
  const { queryClient } = renderWithSession(<Who />);
  await screen.findByText("Status: signedIn");
  queryClient.setQueryData(["deals"], [{ id: 1 }]);
  await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
  expect(await screen.findByText("Status: signedOut")).toBeInTheDocument();
  expect(queryClient.getQueryData(["deals"])).toBeUndefined();
});

test("when the API refuses the token, the session signs out", async () => {
  mockApi({ "GET /api/me": DANA, "GET /api/deals": () => ({ status: 401, body: { detail: "Sign in to continue." } }) });
  renderWithSession(<Who />);
  await screen.findByText("Status: signedIn");
  await expect(api.get("/deals")).rejects.toMatchObject({ status: 401 });
  expect(await screen.findByText("Status: signedOut")).toBeInTheDocument();
});

test("when who it is can't be loaded, the session says it's unavailable", async () => {
  mockApi({ "GET /api/me": () => ({ status: 500, body: {} }) });
  renderWithSession(<Who />);
  expect(await screen.findByText("Status: unavailable")).toBeInTheDocument();
});

test("the session uses the client it is given", async () => {
  mockApi({ "GET /api/me": DANA });
  const client = fakeAuthClient();
  renderWithSession(<Who />, { client });
  await userEvent.click(await screen.findByRole("button", { name: "Sign out" }));
  await waitFor(() => expect(client.signOut).toHaveBeenCalled());
});

test("useSession needs the provider", () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  expect(() => render(<Who />)).toThrow("useSession needs an AuthProvider around it.");
});
