import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { TimelineEntry } from "../activities/queries";
import { RecentActivity } from "./RecentActivity";

function activity(overrides: Partial<TimelineEntry>): TimelineEntry {
  return {
    id: 1,
    type: "note",
    contact_id: 10,
    deal_id: null,
    contact_name: "Ada Acme",
    deal_name: null,
    description: "Met at the trade fair",
    occurred_at: "2026-12-10T09:30:00",
    follow_up_date: null,
    done: false,
    from_stage: null,
    to_stage: null,
    created_at: "2026-12-10T09:30:00",
    created_by: null,
    updated_at: "2026-12-10T09:30:00",
    updated_by: null,
    ...overrides,
  };
}

function setup(entries: TimelineEntry[]) {
  render(
    <MemoryRouter>
      <RecentActivity entries={entries} />
    </MemoryRouter>,
  );
}

test("with nothing logged, the panel says so", () => {
  setup([]);
  expect(screen.getByText("Nothing logged yet.")).toBeInTheDocument();
});

test("each entry shows its type, text, a link to its contact or deal, and when it happened", () => {
  setup([
    activity({ id: 2, type: "call", description: "Agreed on a trial", deal_id: 5, deal_name: "Fleet tablets" }),
    activity({ id: 1, type: "email", description: "Sent the brochure", occurred_at: "2026-12-09T16:45:00" }),
  ]);
  const [onDeal, onContact] = screen.getAllByRole("listitem");
  expect(onDeal).toHaveTextContent("Call");
  expect(onDeal).toHaveTextContent("Agreed on a trial");
  expect(within(onDeal).getByRole("link", { name: "Fleet tablets" })).toHaveAttribute("href", "/deals/5");
  expect(onDeal).toHaveTextContent("10.12.2026 09:30");
  expect(onContact).toHaveTextContent("Email");
  expect(within(onContact).getByRole("link", { name: "Ada Acme" })).toHaveAttribute("href", "/contacts/10");
  expect(onContact).toHaveTextContent("09.12.2026 16:45");
});

test("a stage change shows the two stages as a move", () => {
  setup([
    activity({
      type: "stage_change",
      description: "",
      deal_id: 5,
      deal_name: "Fleet tablets",
      from_stage: "Proposal",
      to_stage: "Negotiation",
    }),
  ]);
  expect(screen.getByRole("listitem")).toHaveTextContent("Stage changeMoved from Proposal→ to Negotiation");
});

test("each entry shows who added it after the date and time", () => {
  setup([
    activity({ id: 2, created_by: { id: "dana", name: "Dana Ortiz", initials: "DO" } }),
    activity({ id: 1, description: "From the sample data" }),
  ]);
  const [byDana, sample] = screen.getAllByRole("listitem");
  expect(byDana).toHaveTextContent("10.12.2026 09:30 · Dana Ortiz");
  expect(sample).toHaveTextContent("10.12.2026 09:30 · Sample data");
});
