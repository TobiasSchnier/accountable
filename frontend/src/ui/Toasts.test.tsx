import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { Toasts, toast } from "./Toasts";

beforeEach(() => {
  vi.useFakeTimers();
  render(<Toasts />);
});

afterEach(() => {
  act(() => vi.runAllTimers());
  vi.useRealTimers();
});

const shown = () => [...screen.getByRole("status").children].map((el) => el.textContent);

test("a toast shows its message in a polite live region", () => {
  act(() => toast("Deal saved."));
  expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  expect(screen.getByRole("status")).toHaveTextContent("Deal saved.");
});

test("a message goes away by itself after a few seconds", () => {
  act(() => toast("Deal saved."));
  act(() => vi.advanceTimersByTime(3400));
  expect(screen.queryByText("Deal saved.")).toBeInTheDocument();
  act(() => vi.advanceTimersByTime(200));
  expect(screen.queryByText("Deal saved.")).not.toBeInTheDocument();
});

test("an error stays longer than a message", () => {
  act(() => {
    toast("Deal saved.");
    toast.error("Couldn't save the deal. Try again.");
  });
  act(() => vi.advanceTimersByTime(4000));
  expect(shown()).toEqual(["Couldn't save the deal. Try again."]);
  act(() => vi.advanceTimersByTime(3100));
  expect(shown()).toEqual([]);
});

test("at most four show at once, the oldest going first", () => {
  act(() => {
    for (const n of [1, 2, 3, 4, 5]) toast(`Message ${n}.`);
  });
  expect(shown()).toEqual(["Message 2.", "Message 3.", "Message 4.", "Message 5."]);
});
