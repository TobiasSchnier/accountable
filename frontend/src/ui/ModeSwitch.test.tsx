import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach } from "vitest";
import { readMode } from "../theme";
import { ModeSwitch } from "./ModeSwitch";

afterEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

const pageTheme = () => document.documentElement.dataset.theme ?? "light";

test("it shows a switch named Dark mode, off when the page is light", () => {
  render(<ModeSwitch />);
  const toggle = screen.getByRole("switch", { name: "Dark mode" });
  expect(toggle).not.toBeChecked();
  expect(toggle).toHaveAttribute("data-tip", "Dark mode");
});

test("it starts on when <html> is already dark", () => {
  document.documentElement.dataset.theme = "dark";
  render(<ModeSwitch />);
  expect(screen.getByRole("switch", { name: "Dark mode" })).toBeChecked();
});

test("a click turns dark mode on and saves it, and a second click goes back to light", async () => {
  render(<ModeSwitch />);
  const toggle = screen.getByRole("switch", { name: "Dark mode" });

  await userEvent.click(toggle);
  expect(toggle).toBeChecked();
  expect(pageTheme()).toBe("dark");
  expect(readMode()).toBe("dark");

  await userEvent.click(toggle);
  expect(toggle).not.toBeChecked();
  expect(pageTheme()).toBe("light");
  expect(readMode()).toBe("light");
});

test("Space and Enter toggle it from the keyboard", async () => {
  render(<ModeSwitch />);
  const toggle = screen.getByRole("switch", { name: "Dark mode" });
  await userEvent.tab();
  expect(toggle).toHaveFocus();

  await userEvent.keyboard(" ");
  expect(toggle).toBeChecked();
  expect(pageTheme()).toBe("dark");

  await userEvent.keyboard("{Enter}");
  expect(toggle).not.toBeChecked();
  expect(pageTheme()).toBe("light");
});
