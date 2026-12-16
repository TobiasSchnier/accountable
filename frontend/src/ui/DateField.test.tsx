import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { DateField } from "./DateField";

// The time list measures itself, which jsdom can't do.
beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Holds the value the way a form does, and reports each change. */
function setup(initial: string | null, props: Partial<Parameters<typeof DateField>[0]> = {}) {
  const changes: (string | null)[] = [];
  function Form() {
    const [value, setValue] = useState(initial);
    return (
      <DateField
        id="close-date"
        value={value}
        onChange={(next) => {
          changes.push(next);
          setValue(next);
        }}
        {...props}
      />
    );
  }
  render(<Form />);
  return { changes, input: screen.getByRole("textbox") };
}

test("a date shows day first", () => {
  const { input } = setup("2026-12-13");
  expect(input).toHaveValue("13.12.2026");
});

test("a date and time shows day first with a 24-hour time", () => {
  const { input } = setup("2026-12-13T14:30:00", { withTime: true });
  expect(input).toHaveValue("13.12.2026 14:30");
});

test("an empty field shows the expected format as a hint", () => {
  expect(setup(null).input).toHaveAttribute("placeholder", "dd.mm.yyyy");
});

test("an empty date-and-time field hints at the time too", () => {
  expect(setup(null, { withTime: true }).input).toHaveAttribute("placeholder", "dd.mm.yyyy hh:mm");
});

test("a custom hint replaces the format", () => {
  expect(setup(null, { placeholder: "No follow-up" }).input).toHaveAttribute("placeholder", "No follow-up");
});

test("a date typed day first is saved as ISO", async () => {
  const { input, changes } = setup(null);
  await userEvent.type(input, "01.02.2027");
  expect(changes.at(-1)).toBe("2027-02-01");
});

test("a date and time typed day first is saved as an ISO date-time", async () => {
  const { input, changes } = setup(null, { withTime: true });
  await userEvent.type(input, "13.12.2026 09:05");
  expect(changes.at(-1)).toBe("2026-12-13T09:05:00");
});

test("clearing the field saves no date", async () => {
  const { input, changes } = setup("2026-12-13");
  await userEvent.clear(input);
  expect(changes.at(-1)).toBeNull();
});

test("picking a day in the calendar saves it", async () => {
  const { input, changes } = setup("2026-12-13");
  await userEvent.click(input);
  await userEvent.click(screen.getByRole("gridcell", { name: "Choose Thursday, December 24th, 2026" }));
  expect(changes.at(-1)).toBe("2026-12-24");
  expect(input).toHaveValue("24.12.2026");
});

test("the calendar weeks start on Monday", async () => {
  const { input } = setup("2026-12-13");
  await userEvent.click(input);
  const calendar = screen.getByRole("dialog");
  expect(within(calendar).getAllByRole("columnheader")[0]).toHaveAccessibleName("Monday");
});

test("an invalid field is marked invalid and described by its error", () => {
  const { input } = setup(null, { "aria-invalid": true, "aria-describedby": "close-date-error" });
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAttribute("aria-describedby", "close-date-error");
});

test("a valid field isn't marked invalid", () => {
  const { input } = setup(null, { "aria-invalid": false });
  expect(input).not.toHaveAttribute("aria-invalid", "true");
});

test("the label points at the input", () => {
  render(
    <>
      <label htmlFor="follow-up">Follow-up</label>
      <DateField id="follow-up" value={null} onChange={vi.fn()} />
    </>,
  );
  expect(screen.getByLabelText("Follow-up")).toHaveAttribute("id", "follow-up");
});
