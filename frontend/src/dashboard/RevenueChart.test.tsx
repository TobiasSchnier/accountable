import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RevenueChart } from "./RevenueChart";
import type { MonthFigures } from "./queries";

const revenue = [12_000, 0, 30_500, 8_000, 0, 64_000, 20_000, 15_000, 0, 41_000, 80_000, 45_250];
const months: MonthFigures[] = revenue.map((value, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue: value,
  won: i === 0 ? 1 : 3,
  lost: 0,
}));

/** jsdom lays the chart out 100 px wide, so its plot runs from about x 52 (January) to x 80 (December). */
function hoverMonth(edge: "first" | "last") {
  const chart = screen.getByTestId("revenue-chart").querySelector("svg")!;
  fireEvent.mouseMove(chart, { clientX: edge === "first" ? 52 : 80, clientY: 100 });
  return chart;
}

test("above the chart, this month's revenue so far and last month's", () => {
  render(<RevenueChart months={months} />);
  expect(screen.getByText("€45,250")).toBeInTheDocument();
  expect(screen.getByText("in December so far, €80,000 in November")).toBeInTheDocument();
});

test("screen readers get the chart as text: the total, the best month and every month", () => {
  render(<RevenueChart months={months} />);
  expect(
    screen.getByText(
      "Revenue won per month over the last 12 months, €315,750 in all. Highest in Nov 26 with €80,000. " +
        "Jan 26: €12,000, Feb 26: €0, Mar 26: €30,500, Apr 26: €8,000, May 26: €0, Jun 26: €64,000, " +
        "Jul 26: €20,000, Aug 26: €15,000, Sep 26: €0, Oct 26: €41,000, Nov 26: €80,000, Dec 26: €45,250.",
    ),
  ).toBeInTheDocument();
});

test("hovering a month shows its revenue and deals won, and leaving hides it", async () => {
  render(<RevenueChart months={months} />);
  const chart = hoverMonth("last");
  expect(await screen.findByText("3 deals won")).toBeInTheDocument();

  hoverMonth("first");
  expect(await screen.findByText("1 deal won")).toBeInTheDocument();

  fireEvent.mouseLeave(chart.parentElement!);
  await waitFor(() => expect(screen.queryByText("1 deal won")).not.toBeInTheDocument());
});
