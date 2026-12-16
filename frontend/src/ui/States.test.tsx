import { render, screen } from "@testing-library/react";
import { LoadError, Loading, NotFound } from "./States";

test("loading is announced as a status", () => {
  render(<Loading />);
  expect(screen.getByRole("status")).toHaveTextContent("Loading…");
});

test("a load error says what failed and what to do", () => {
  render(<LoadError what="deals" />);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Couldn't load the deals. Check that Accountable is running, then refresh the page.",
  );
});

test("a missing record says it may have been deleted", () => {
  render(<NotFound what="contact" />);
  expect(screen.getByRole("alert")).toHaveTextContent("This contact doesn't exist. It may have been deleted.");
});
