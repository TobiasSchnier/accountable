import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter } from "react-router";
import { Funnel } from "./Funnel";
import type { FunnelStage } from "./queries";

const funnel: FunnelStage[] = [
  { stage: "New", count: 10, value: 1_000_000, share: null },
  { stage: "Qualified", count: 8, value: 800_000, share: 80 },
  { stage: "Proposal", count: 4, value: 400_000, share: 50 },
  { stage: "Negotiation", count: 0, value: 0, share: 0 },
  { stage: "Won", count: 0, value: 0, share: null },
];

function setup(stages = funnel) {
  const router = createMemoryRouter([
    { path: "/", element: <Funnel funnel={stages} /> },
    { path: "/pipeline", element: <h1>Pipeline</h1> },
  ]);
  render(<RouterProvider router={router} />);
}

test("screen readers get the funnel as text, each stage with its deals, value and share of the stage before", () => {
  setup();
  expect(
    screen.getByText(
      "Pipeline funnel, the value of the open and won deals that reached each stage: " +
        "New, 10 deals, €1,000,000; Qualified, 8 deals, €800,000, 80% of New; " +
        "Proposal, 4 deals, €400,000, 50% of Qualified; Negotiation, 0 deals, €0, 0% of Proposal; Won, 0 deals, €0.",
    ),
  ).toBeInTheDocument();
});

test("each stage shows its name, deals, value and share of the stage before", () => {
  setup();
  const qualified = screen.getByRole("link", { name: "Qualified: 8 deals, €800,000. Open the pipeline" });
  expect(qualified).toHaveTextContent("€800KQualified8 deals80% of New");
  expect(screen.getByRole("link", { name: /^New:/ })).toHaveTextContent("€1MNew10 dealsopen and won");
  expect(screen.getByRole("link", { name: /^Proposal:/ })).toHaveTextContent("4 deals50% of Qualified");
  expect(screen.getByRole("link", { name: /^Won:/ })).toHaveTextContent(/€0Won0 deals$/);
});

test("a stage with one deal says deal, not deals", () => {
  setup([{ stage: "New", count: 1, value: 20_000, share: null }]);
  expect(screen.getByRole("link", { name: /^New: 1 deal,/ })).toHaveTextContent("€20KNew1 dealopen and won");
});

test("clicking a stage opens the pipeline", async () => {
  setup();
  await userEvent.click(screen.getByRole("link", { name: /^Proposal:/ }));
  expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
});

test("a stage reached with the keyboard opens the pipeline on Enter, and tabbing on stays put", async () => {
  setup();
  await userEvent.tab();
  expect(screen.getByRole("link", { name: /^New:/ })).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole("link", { name: /^Qualified:/ })).toHaveFocus();
  expect(screen.queryByRole("heading", { name: "Pipeline" })).not.toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  expect(screen.getByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
});
