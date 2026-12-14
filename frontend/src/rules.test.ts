import { PROBABILITY, STAGES, expectedRevenue, isLate, isOpen, isOverdue, openTotals, totals } from "./rules";

const today = "2026-12-13";

test("open per stage", () => {
  expect(STAGES.filter(isOpen)).toEqual(["New", "Qualified", "Proposal", "Negotiation"]);
});

test("each stage's usual probability", () => {
  expect(PROBABILITY).toEqual({ New: 10, Qualified: 20, Proposal: 40, Negotiation: 60, Won: 100, Lost: 0 });
});

test("late before today, not on or after it, and never without a date", () => {
  expect(isLate({ stage: "Proposal", close_date: "2026-12-12" }, today)).toBe(true);
  expect(isLate({ stage: "Proposal", close_date: "2026-12-13" }, today)).toBe(false);
  expect(isLate({ stage: "Proposal", close_date: "2026-12-14" }, today)).toBe(false);
  expect(isLate({ stage: "Proposal", close_date: null }, today)).toBe(false);
});

test("won and lost deals are never late", () => {
  expect(isLate({ stage: "Won", close_date: "2026-01-01" }, today)).toBe(false);
  expect(isLate({ stage: "Lost", close_date: "2026-01-01" }, today)).toBe(false);
});

test("overdue for follow-ups before today, not for done ones", () => {
  expect(isOverdue({ follow_up_date: "2026-12-12", done: false }, today)).toBe(true);
  expect(isOverdue({ follow_up_date: "2026-12-13", done: false }, today)).toBe(false);
  expect(isOverdue({ follow_up_date: "2026-12-12", done: true }, today)).toBe(false);
  expect(isOverdue({ follow_up_date: null, done: false }, today)).toBe(false);
});

test("expected revenue and totals", () => {
  expect(expectedRevenue({ value: 10_000, probability: 40 })).toBe(4_000);
  const deals = [
    { stage: "New" as const, value: 10_000, probability: 10 },
    { stage: "Proposal" as const, value: 20_000, probability: 50 },
    { stage: "Won" as const, value: 5_000, probability: 100 },
  ];
  expect(totals(deals)).toEqual({ count: 3, value: 35_000, expected: 16_000 });
  expect(openTotals(deals)).toEqual({ count: 2, value: 30_000, expected: 11_000 });
});
