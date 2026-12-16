import { render, screen } from "@testing-library/react";
import { OpenByStage } from "./OpenByStage";
import type { Dashboard } from "./queries";

const open: Dashboard["open"] = {
  value: 650_000,
  count: 6,
  late_count: 1,
  expected: 230_000,
  by_stage: [
    { stage: "New", count: 1, value: 50_000, expected: 5_000 },
    { stage: "Qualified", count: 2, value: 100_000, expected: 20_000 },
    { stage: "Proposal", count: 3, value: 500_000, expected: 200_000 },
    { stage: "Negotiation", count: 0, value: 0, expected: 0 },
  ],
};

test("each open stage shows its deals, a bar for its value, its value and expected revenue", () => {
  render(<OpenByStage open={open} />);
  expect(screen.getByText("New").closest("div")).toHaveTextContent("New1 deal");
  expect(screen.getByText("Proposal").closest("div")).toHaveTextContent("Proposal3 deals");
  expect(screen.getByRole("img", { name: "Proposal: €500,000" })).toBeInTheDocument();
  expect(screen.getByRole("img", { name: "Negotiation: €0" })).toBeInTheDocument();
  expect(screen.getByText("€500,000").closest("div")).toHaveTextContent("€500,000€200,000 exp.");
});

test("the open total sits below the stages", () => {
  render(<OpenByStage open={open} />);
  expect(screen.getByText("Open").parentElement).toHaveTextContent("Open€650,000€230,000 exp.");
});
