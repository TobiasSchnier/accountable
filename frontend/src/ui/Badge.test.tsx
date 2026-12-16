import { render, screen } from "@testing-library/react";
import { LateBadge, StageBadge, StatusBadge } from "./Badge";

test("a stage badge names the stage", () => {
  render(<StageBadge stage="Negotiation" />);
  expect(screen.getByText("Negotiation")).toBeInTheDocument();
});

test("a small stage badge still names the stage", () => {
  render(<StageBadge stage="Won" small />);
  expect(screen.getByText("Won")).toBeInTheDocument();
});

test("a status badge names the status", () => {
  render(<StatusBadge status="Customer" />);
  expect(screen.getByText("Customer")).toBeInTheDocument();
});

test("a late badge says Late", () => {
  render(<LateBadge />);
  expect(screen.getByText("Late")).toBeInTheDocument();
});
