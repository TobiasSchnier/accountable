import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { fakeAuthClient, mockApi, renderWithSession } from "../test-utils";
import { SignInError } from "./client";
import { SignInPage } from "./SignInPage";

afterEach(() => {
  vi.unstubAllGlobals();
});

const email = () => screen.getByLabelText("Email");
const password = () => screen.getByLabelText("Password");
const signInButton = () => screen.getByRole("button", { name: /Sign in|Signing in/ });

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi(routes);
  renderWithSession(<SignInPage />, { signedIn: false });
  return calls;
}

test("it shows the wordmark, the heading, both fields and the button", () => {
  setup();
  expect(screen.getByText("Accountable")).toBeInTheDocument();
  expect(screen.getByText("Sales, accounted for.")).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1, name: "Sign in" })).toBeInTheDocument();
  expect(email()).toHaveAttribute("type", "email");
  expect(password()).toHaveAttribute("type", "password");
  expect(signInButton()).toHaveTextContent("Sign in");
});

test("empty fields each say what's missing, and nothing is sent", async () => {
  const calls = setup();
  await userEvent.click(signInButton());
  expect(screen.getByText("Enter your email.")).toBeInTheDocument();
  expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  expect(email()).toHaveAttribute("aria-invalid", "true");
  expect(calls).toEqual([]);
});

test("Enter in the password field signs in", async () => {
  const calls = setup({ "POST /api/local-sign-in": { access_token: "dana-token" } });
  await userEvent.type(email(), "dana@accountable.example");
  await userEvent.type(password(), "accountable{Enter}");
  expect(calls[0]).toMatchObject({ method: "POST", path: "/api/local-sign-in" });
  expect(localStorage.getItem("accountable-local-token")).toBe("dana-token");
});

test("a wrong password says the email and password don't match", async () => {
  setup({ "POST /api/local-sign-in": () => ({ status: 400, body: { detail: "No match." } }) });
  await userEvent.type(email(), "dana@accountable.example");
  await userEvent.type(password(), "wrong{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("That email and password don't match.");
  expect(signInButton()).toBeEnabled();
});

test("a sign-in service that can't be reached says to try again", async () => {
  const client = fakeAuthClient({ signIn: vi.fn(async () => Promise.reject(new SignInError("unreachable"))) });
  mockApi({});
  renderWithSession(<SignInPage />, { signedIn: false, client });
  await userEvent.type(email(), "dana@team.example");
  await userEvent.type(password(), "secret{Enter}");
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't reach the sign-in service. Try again.");
});

test("while it waits, the button reads Signing in… and can't be pressed again", async () => {
  let finish = () => {};
  const signIn = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
  mockApi({});
  renderWithSession(<SignInPage />, { signedIn: false, client: fakeAuthClient({ signIn }) });
  await userEvent.type(email(), "dana@team.example");
  await userEvent.type(password(), "secret");
  await userEvent.click(signInButton());
  expect(signInButton()).toHaveTextContent("Signing in…");
  expect(signInButton()).toBeDisabled();
  await userEvent.click(signInButton());
  expect(signIn).toHaveBeenCalledTimes(1);
  finish();
});

test("locally, the note under the form names the two local people", () => {
  setup();
  expect(
    screen.getByText(
      "Local sign-in. Use dana@accountable.example or sam@accountable.example with the password accountable.",
    ),
  ).toBeInTheDocument();
});

test("with Supabase, the note says who adds people", async () => {
  mockApi({});
  renderWithSession(<SignInPage />, { signedIn: false, client: fakeAuthClient() });
  expect(screen.getByText("No account yet? Ask whoever looks after Accountable to add you.")).toBeInTheDocument();
});
