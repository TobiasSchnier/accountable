import { afterEach, vi } from "vitest";
import { applyMode, chooseTheme, followSystem, modeFor, readTheme, saveTheme, systemMode } from "./theme";

type Listener = () => void;

/** Stands in for the device's light or dark setting, which jsdom doesn't have. */
function fakeDevice(dark: boolean) {
  const listeners = new Set<Listener>();
  const query = {
    get matches() {
      return dark;
    },
    addEventListener: (_: string, listener: Listener) => listeners.add(listener),
    removeEventListener: (_: string, listener: Listener) => listeners.delete(listener),
  };
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => query),
  );
  return {
    listeners,
    turn(nowDark: boolean) {
      dark = nowDark;
      listeners.forEach((listener) => listener());
    },
  };
}

const shown = () => document.documentElement.dataset.theme;

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.removeAttribute("style");
});

test("no saved choice means System", () => {
  expect(readTheme()).toBe("system");
});

test("an earlier light or dark choice is kept, under the same key", () => {
  localStorage.setItem("accountable-mode", "dark");
  expect(readTheme()).toBe("dark");
  localStorage.setItem("accountable-mode", "light");
  expect(readTheme()).toBe("light");
});

test("a choice is saved, and an unknown value means System", () => {
  saveTheme("dark");
  expect(readTheme()).toBe("dark");
  saveTheme("system");
  expect(readTheme()).toBe("system");
  localStorage.setItem("accountable-mode", "midnight");
  expect(readTheme()).toBe("system");
});

test("storage that throws means System, and saving doesn't throw", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("full");
  });
  expect(readTheme()).toBe("system");
  expect(() => saveTheme("dark")).not.toThrow();
});

test("System is the device's setting, and light where the browser can't tell", () => {
  fakeDevice(true);
  expect(systemMode()).toBe("dark");
  expect(modeFor("system")).toBe("dark");
  expect(modeFor("light")).toBe("light");
  vi.stubGlobal("matchMedia", undefined);
  expect(systemMode()).toBe("light");
});

test("applying a mode sets the attribute and the color scheme", () => {
  applyMode("dark");
  expect(shown()).toBe("dark");
  expect(document.documentElement.style.colorScheme).toBe("dark");
});

test("choosing saves and shows the choice", () => {
  fakeDevice(true);
  chooseTheme("light");
  expect(readTheme()).toBe("light");
  expect(shown()).toBe("light");
  chooseTheme("system");
  expect(shown()).toBe("dark");
});

test("while System is chosen the page follows the device as it changes, and stops when asked", () => {
  const device = fakeDevice(false);
  chooseTheme("system");
  const stop = followSystem();
  device.turn(true);
  expect(shown()).toBe("dark");
  device.turn(false);
  expect(shown()).toBe("light");
  stop();
  expect(device.listeners.size).toBe(0);
});

test("a light or dark choice ignores the device", () => {
  const device = fakeDevice(false);
  chooseTheme("light");
  followSystem();
  device.turn(true);
  expect(shown()).toBe("light");
});

test("following does nothing where the browser can't tell", () => {
  vi.stubGlobal("matchMedia", undefined);
  expect(() => followSystem()()).not.toThrow();
});
