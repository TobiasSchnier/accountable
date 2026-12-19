import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { DANA, fakeAuthClient, mockApi, renderWithSession } from "../test-utils";
import { UserMenu } from "./UserMenu";

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

async function setup(client = fakeAuthClient()) {
  mockApi({ "GET /api/me": DANA });
  renderWithSession(
    <>
      <UserMenu />
      <button type="button">Elsewhere</button>
    </>,
    { client },
  );
  const initials = await screen.findByRole("button", { name: "Dana Ortiz" });
  return { client, initials, user: userEvent.setup() };
}

const menu = () => screen.queryByRole("menu", { name: "User menu" });

test("the initials have your name as their label and tooltip, and the menu starts closed", async () => {
  const { initials } = await setup();
  expect(initials).toHaveTextContent("DO");
  expect(initials).toHaveAttribute("title", "Dana Ortiz");
  expect(initials).toHaveAttribute("aria-haspopup", "menu");
  expect(initials).toHaveAttribute("aria-expanded", "false");
  expect(menu()).not.toBeInTheDocument();
});

test("a click opens it, showing your name, email, the theme with System marked, and Sign out", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  expect(menu()).toHaveTextContent(/^Dana Ortizdana@accountable\.exampleThemeLightDarkSystemSign out$/);
  expect(initials).toHaveAttribute("aria-expanded", "true");
  const checked = screen.getAllByRole("menuitemradio").filter((item) => item.getAttribute("aria-checked") === "true");
  expect(checked.map((item) => item.textContent)).toEqual(["System"]);
});

test("the saved theme is the one marked", async () => {
  localStorage.setItem("accountable-mode", "dark");
  const { initials, user } = await setup();
  await user.click(initials);
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
});

test.each(["{Enter}", " "])("%s opens it with the first item focused", async (key) => {
  const { initials, user } = await setup();
  initials.focus();
  await user.keyboard(key);
  expect(menu()).toBeInTheDocument();
  expect(screen.getByRole("menuitemradio", { name: "Light" })).toHaveFocus();
});

test("the arrow keys move between items and wrap, Home and End jump", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  const item = (name: string) => screen.getByText(name).closest("button");
  await user.keyboard("{ArrowDown}");
  expect(item("Dark")).toHaveFocus();
  await user.keyboard("{ArrowRight}{ArrowDown}");
  expect(item("Sign out")).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(item("Light")).toHaveFocus();
  await user.keyboard("{ArrowUp}");
  expect(item("Sign out")).toHaveFocus();
  await user.keyboard("{ArrowLeft}");
  expect(item("System")).toHaveFocus();
  await user.keyboard("{Home}");
  expect(item("Light")).toHaveFocus();
  await user.keyboard("{End}");
  expect(item("Sign out")).toHaveFocus();
});

test("Esc closes it and puts the focus back on the initials", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  await user.keyboard("{Escape}");
  expect(menu()).not.toBeInTheDocument();
  expect(initials).toHaveFocus();
});

test("a click outside closes it, and so does Tab", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  await user.click(screen.getByRole("button", { name: "Elsewhere" }));
  expect(menu()).not.toBeInTheDocument();
  await user.click(initials);
  await user.keyboard("{Tab}");
  expect(menu()).not.toBeInTheDocument();
});

test("a click on the initials again closes it", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  await user.click(initials);
  expect(menu()).not.toBeInTheDocument();
});

test("choosing a theme applies and saves it, and closes the menu", async () => {
  const { initials, user } = await setup();
  await user.click(initials);
  await user.click(screen.getByRole("menuitemradio", { name: "Dark" }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem("accountable-mode")).toBe("dark");
  expect(menu()).not.toBeInTheDocument();
  await user.click(initials);
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
});

test("Sign out signs out", async () => {
  const { client, initials, user } = await setup();
  await user.click(initials);
  await user.keyboard("{End}{Enter}");
  await waitFor(() => expect(client.signOut).toHaveBeenCalled());
});
