import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";

// Each test starts signed out and with no saved theme, as a new browser would.
afterEach(() => {
  localStorage.clear();
});
