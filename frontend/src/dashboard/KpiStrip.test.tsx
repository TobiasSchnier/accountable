import { render, screen, within } from "@testing-library/react";
import { KpiStrip } from "./KpiStrip";
import type { Dashboard } from "./queries";

const months = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue: i * 10_000,
  won: 1,
  lost: 0,
}));

const dashboard: Dashboard = {
  today: "2026-12-16",
  open: {
    value: 1_240_000,
    count: 12,
    late_count: 3,
    expected: 310_000,
    by_stage: [
      { stage: "New", count: 4, value: 240_000, expected: 24_000 },
      { stage: "Qualified", count: 3, value: 500_000, expected: 100_000 },
      { stage: "Proposal", count: 5, value: 500_000, expected: 186_000 },
      { stage: "Negotiation", count: 0, value: 0, expected: 0 },
    ],
  },
  won: { revenue: 850_400, count: 9, lost_count: 3, win_rate: 75 },
  months,
  funnel: [],
  follow_ups: { overdue: [], today: [], upcoming: [] },
  recent: [],
};

const strip = () => screen.getByRole("region", { name: "Headline figures" });

test("the four headline figures show shortened amounts, with the exact amount on hover", () => {
  render(<KpiStrip data={dashboard} />);
  expect(within(strip()).getByText("€1.24M")).toHaveAttribute("title", "€1,240,000");
  expect(within(strip()).getByText("€310K")).toHaveAttribute("title", "€310,000");
  expect(within(strip()).getByText("€850K")).toHaveAttribute("title", "€850,400");
  expect(within(strip()).getByText("75%")).toBeInTheDocument();
});

test("each figure says what's behind it", () => {
  render(<KpiStrip data={dashboard} />);
  expect(strip()).toHaveTextContent("12 open deals, 3 late");
  expect(strip()).toHaveTextContent("25% of the open pipeline");
  expect(strip()).toHaveTextContent("9 deals won");
  expect(strip()).toHaveTextContent("9 won, 3 lost");
});

test("with nothing open or closed, the share is 0% and the win rate is a dash", () => {
  render(
    <KpiStrip
      data={{
        ...dashboard,
        open: { value: 0, count: 0, late_count: 0, expected: 0, by_stage: [] },
        won: { revenue: 0, count: 0, lost_count: 0, win_rate: null },
      }}
    />,
  );
  expect(strip()).toHaveTextContent("0% of the open pipeline");
  expect(within(strip()).getByText("–")).toBeInTheDocument();
  expect(strip()).toHaveTextContent("0 won, 0 lost");
});
