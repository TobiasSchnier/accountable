import { act, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { ApiError } from "../api";
import { Toasts } from "./Toasts";
import { capitalize, checkName, plural, useForm } from "./forms";

beforeEach(() => {
  vi.useFakeTimers();
  render(<Toasts />);
});

afterEach(() => {
  act(() => vi.runAllTimers());
  vi.useRealTimers();
});

function setup() {
  return renderHook(() => useForm({ name: "", value: "" })).result;
}

test("check shows the errors and a message at the top", () => {
  const form = setup();
  let ok = true;
  act(() => {
    ok = form.current.check({ name: "Required." });
  });
  expect(ok).toBe(false);
  expect(form.current.errors).toEqual({ name: "Required." });
  expect(form.current.formError).toBe("Check the highlighted fields.");

  act(() => {
    ok = form.current.check({});
  });
  expect(ok).toBe(true);
  expect(form.current.formError).toBeUndefined();
});

test("changing a field takes its error away and keeps the others", () => {
  const form = setup();
  act(() => {
    form.current.check({ name: "Required.", value: "Required." });
  });
  act(() => form.current.set("name", "Acme"));
  expect(form.current.values.name).toBe("Acme");
  expect(form.current.errors).toEqual({ value: "Required." });

  act(() => form.current.set("name", "Acme Corp"));
  expect(form.current.errors).toEqual({ value: "Required." });
});

test("clearing errors drops the top message only once no field has one", () => {
  const form = setup();
  act(() => {
    form.current.check({ name: "Required.", value: "Required." });
  });
  act(() => form.current.clearErrors("name"));
  expect(form.current.errors).toEqual({ value: "Required." });
  expect(form.current.formError).toBe("Check the highlighted fields.");
  act(() => form.current.clearErrors("value"));
  expect(form.current.errors).toEqual({});
  expect(form.current.formError).toBeUndefined();
});

test("a successful save says so and returns the result", async () => {
  const form = setup();
  let result: number | undefined;
  await act(async () => {
    result = await form.current.save(async () => 42, "deal");
  });
  expect(result).toBe(42);
  expect(screen.getByRole("status")).toHaveTextContent("Deal saved.");
});

test("a 422 puts the server's messages under the fields", async () => {
  const form = setup();
  let result: unknown = "unset";
  await act(async () => {
    result = await form.current.save(async () => {
      throw new ApiError(422, "Check the highlighted fields.", { name: "Already taken." });
    }, "organization");
  });
  expect(result).toBeUndefined();
  expect(form.current.errors).toEqual({ name: "Already taken." });
  expect(form.current.formError).toBe("Check the highlighted fields.");
  expect(screen.getByRole("status")).toBeEmptyDOMElement();
});

test("any other failure says the save didn't work, at the top and in a toast", async () => {
  const form = setup();
  await act(async () => {
    await form.current.save(async () => {
      throw new ApiError(0, "Couldn't reach the server.");
    }, "contact");
  });
  expect(form.current.formError).toBe("Couldn't save the contact. Try again.");
  expect(screen.getByRole("status")).toHaveTextContent("Couldn't save the contact. Try again.");
});

test("a name is required and at most 120 characters", () => {
  expect(checkName("  ")).toBe("Required.");
  expect(checkName("x".repeat(121))).toBe("Use 120 characters or fewer.");
  expect(checkName(` ${"x".repeat(120)} `)).toBeUndefined();
});

test("plural and capitalize", () => {
  expect(plural(1, "deal")).toBe("1 deal");
  expect(plural(3, "deal")).toBe("3 deals");
  expect(plural(2, "activity", "activities")).toBe("2 activities");
  expect(capitalize("organization")).toBe("Organization");
});
