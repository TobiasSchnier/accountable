import { screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, vi } from "vitest";
import { DANA, mockApi, renderWithSession } from "../test-utils";
import { TopBar } from "./TopBar";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("the top bar holds the search box and your initials", async () => {
  mockApi({ "GET /api/me": DANA });
  renderWithSession(
    <MemoryRouter>
      <TopBar />
    </MemoryRouter>,
  );
  expect(screen.getByRole("combobox", { name: "Search organizations, contacts and deals" })).toBeInTheDocument();
  expect(await screen.findByRole("button", { name: "Dana Ortiz" })).toHaveTextContent("DO");
});
