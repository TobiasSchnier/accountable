import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { WonLostChart } from "./WonLostChart";
import type { MonthFigures } from "./queries";

const months: MonthFigures[] = Array.from({ length: 12 }, (_, i) => ({
  month: `2026-${String(i + 1).padStart(2, "0")}-01`,
  revenue: 0,
  won: i % 3,
  lost: i === 11 ? 2 : 0,
}));

/** jsdom lays the chart out 100 px wide, so its plot runs from about x 42 (January) to x 96 (December). */
function hoverMonth(edge: "first" | "last") {
  const chart = screen.getByTestId("won-lost-chart").querySelector("svg")!;
  fireEvent.mouseMove(chart, { clientX: edge === "first" ? 43 : 95, clientY: 100 });
  return chart;
}

test("screen readers get the chart as text: the totals and every month", () => {
  render(<WonLostChart months={months} />);
  expect(
    screen.getByText(
      "Deals won and lost per month over the last 12 months: 12 won and 2 lost. " +
        "Jan 26: 0 won, 0 lost; Feb 26: 1 won, 0 lost; Mar 26: 2 won, 0 lost; Apr 26: 0 won, 0 lost; " +
        "May 26: 1 won, 0 lost; Jun 26: 2 won, 0 lost; Jul 26: 0 won, 0 lost; Aug 26: 1 won, 0 lost; " +
        "Sep 26: 2 won, 0 lost; Oct 26: 0 won, 0 lost; Nov 26: 1 won, 0 lost; Dec 26: 2 won, 2 lost.",
    ),
  ).toBeInTheDocument();
});

test("hovering a month shows how many deals were won and lost, and leaving hides it", async () => {
  render(<WonLostChart months={months} />);
  const chart = hoverMonth("last");
  expect(await screen.findByText("Dec 26")).toBeInTheDocument();
  expect(screen.getByText("2 won")).toBeInTheDocument();
  expect(screen.getByText("2 lost")).toBeInTheDocument();

  hoverMonth("first");
  expect(await screen.findByText("Jan 26")).toBeInTheDocument();
  expect(screen.getByText("0 won")).toBeInTheDocument();

  fireEvent.mouseLeave(chart.parentElement!);
  await waitFor(() => expect(screen.queryByText("Jan 26")).not.toBeInTheDocument());
});
