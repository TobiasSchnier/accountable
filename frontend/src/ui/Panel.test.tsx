import { render, screen } from "@testing-library/react";
import { Panel } from "./Panel";

test("a panel shows its title as a heading above its content", () => {
  render(
    <Panel title="Open by stage">
      <p>Chart</p>
    </Panel>,
  );
  expect(screen.getByRole("heading", { level: 2, name: "Open by stage" })).toBeInTheDocument();
  expect(screen.getByText("Chart")).toBeInTheDocument();
});

test("a panel shows its meta and actions in the heading row", () => {
  render(
    <Panel title="Follow-ups" meta="3 overdue" actions={<button>Mark done</button>}>
      <p>List</p>
    </Panel>,
  );
  expect(screen.getByText("3 overdue")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Mark done" })).toBeInTheDocument();
});

test("a panel can have actions without a title", () => {
  render(
    <Panel actions={<button>Log activity</button>}>
      <p>Timeline</p>
    </Panel>,
  );
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log activity" })).toBeInTheDocument();
});

test("a panel with only a meta line shows it", () => {
  render(
    <Panel meta="Updated today" flush className="extra">
      <p>Body</p>
    </Panel>,
  );
  expect(screen.getByText("Updated today")).toBeInTheDocument();
});

test("a panel without a heading row shows just its content", () => {
  render(
    <Panel>
      <p>Only content</p>
    </Panel>,
  );
  expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  expect(screen.getByText("Only content")).toBeInTheDocument();
});
