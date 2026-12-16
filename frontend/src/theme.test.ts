import { afterEach, vi } from "vitest";
import { applyMode, readMode, saveMode, shownMode } from "./theme";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

test("it reads light mode when nothing is saved", () => {
  expect(readMode()).toBe("light");
});

test("it reads dark mode after saving dark, and light after saving light", () => {
  saveMode("dark");
  expect(readMode()).toBe("dark");
  saveMode("light");
  expect(readMode()).toBe("light");
});

test("it reads light mode when the saved value is anything else", () => {
  saveMode("dark");
  localStorage.setItem(localStorage.key(0)!, "midnight");
  expect(readMode()).toBe("light");
});

test("it reads light mode, and saving doesn't throw, when local storage throws", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("full");
  });
  expect(readMode()).toBe("light");
  expect(() => saveMode("dark")).not.toThrow();
});

test("applying a mode sets data-theme and color-scheme on <html>", () => {
  applyMode("dark");
  expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
  expect(shownMode()).toBe("dark");
  applyMode("light");
  expect(document.documentElement).toHaveAttribute("data-theme", "light");
  expect(document.documentElement.style.colorScheme).toBe("light");
  expect(shownMode()).toBe("light");
});
