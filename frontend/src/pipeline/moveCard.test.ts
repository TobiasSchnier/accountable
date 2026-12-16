import { boardTotals, columnTotals, moveCard, toColumns, type CardLike } from "./moveCard";

const today = "2026-12-13";

function card(
  id: number,
  stage: CardLike["stage"],
  position: number,
  value = 1000,
  probability?: number,
  close_date: string | null = "2027-01-15",
): CardLike {
  const usual = { New: 10, Qualified: 20, Proposal: 40, Negotiation: 60, Won: 100, Lost: 0 }[stage];
  return { id, stage, position, value, probability: probability ?? usual, close_date, is_late: false };
}

const deals = [
  card(1, "Proposal", 0, 10_000),
  card(2, "Proposal", 1, 20_000),
  card(3, "Proposal", 2, 30_000),
  card(4, "Negotiation", 0, 40_000),
  card(5, "Negotiation", 1, 50_000),
  card(6, "Won", 0, 60_000, 100, "2026-11-01"),
];
const ids = (cards: CardLike[]) => cards.map((c) => c.id);

test("columns are in card order", () => {
  const shuffled = [deals[2], deals[0], deals[5], deals[1], deals[4], deals[3]];
  const columns = toColumns(shuffled);
  expect(ids(columns.Proposal)).toEqual([1, 2, 3]);
  expect(ids(columns.Negotiation)).toEqual([4, 5]);
  expect(columns.New).toEqual([]);
});

test("a drop within a column, down and up", () => {
  const columns = toColumns(deals);
  expect(ids(moveCard(columns, 1, "Proposal", 2, today).Proposal)).toEqual([2, 3, 1]);
  expect(ids(moveCard(columns, 3, "Proposal", 0, today).Proposal)).toEqual([3, 1, 2]);
  expect(moveCard(columns, 3, "Proposal", 0, today).Proposal.map((c) => c.position)).toEqual([0, 1, 2]);
});

test("a drop across columns, at the top, middle and end", () => {
  const columns = toColumns(deals);
  for (const [index, expected] of [
    [0, [2, 4, 5]],
    [1, [4, 2, 5]],
    [2, [4, 5, 2]],
    [99, [4, 5, 2]],
  ] as const) {
    const next = moveCard(columns, 2, "Negotiation", index, today);
    expect(ids(next.Negotiation)).toEqual(expected);
    expect(ids(next.Proposal)).toEqual([1, 3]);
    expect(next.Proposal.map((c) => c.position)).toEqual([0, 1]);
    expect(next.Negotiation.map((c) => c.position)).toEqual([0, 1, 2]);
  }
});

test("a change of stage applies the new probability", () => {
  const next = moveCard(
    toColumns([...deals, { ...card(7, "Proposal", 3), probability: 55 }]),
    7,
    "Negotiation",
    0,
    today,
  );
  expect(next.Negotiation[0]).toMatchObject({ id: 7, stage: "Negotiation", probability: 60 });
});

test("a move within a column keeps a hand-set probability", () => {
  const next = moveCard(toColumns([...deals, { ...card(7, "Proposal", 3), probability: 55 }]), 7, "Proposal", 0, today);
  expect(next.Proposal[0]).toMatchObject({ id: 7, probability: 55 });
});

test("won and lost take today as the close date, and reopening clears it", () => {
  const columns = toColumns(deals);
  expect(moveCard(columns, 1, "Won", 0, today).Won[0]).toMatchObject({ id: 1, close_date: today, probability: 100 });
  expect(moveCard(columns, 1, "Lost", 0, today).Lost[0]).toMatchObject({ id: 1, close_date: today, probability: 0 });
  expect(moveCard(columns, 6, "Proposal", 0, today).Proposal[0]).toMatchObject({
    id: 6,
    close_date: null,
    probability: 40,
  });
});

test("late is worked out again after a move", () => {
  const late = { ...card(8, "Proposal", 3, 5000, 40, "2026-12-01"), is_late: true };
  const columns = toColumns([...deals, late]);
  expect(moveCard(columns, 8, "Negotiation", 0, today).Negotiation[0].is_late).toBe(true);
  expect(moveCard(columns, 8, "Won", 0, today).Won[0].is_late).toBe(false);
});

test("column and board totals after a move", () => {
  const columns = toColumns(deals);
  expect(columnTotals(columns.Proposal)).toEqual({ count: 3, value: 60_000, expected: 24_000 });
  expect(boardTotals(columns)).toEqual({ count: 5, value: 150_000, expected: 24_000 + 54_000 });

  const next = moveCard(columns, 3, "Negotiation", 0, today);
  expect(columnTotals(next.Proposal)).toEqual({ count: 2, value: 30_000, expected: 12_000 });
  expect(columnTotals(next.Negotiation)).toEqual({ count: 3, value: 120_000, expected: 72_000 });
  expect(boardTotals(next)).toEqual({ count: 5, value: 150_000, expected: 84_000 });

  const won = moveCard(columns, 3, "Won", 0, today);
  expect(boardTotals(won)).toEqual({ count: 4, value: 120_000, expected: 12_000 + 54_000 });
  expect(columnTotals(won.Won)).toEqual({ count: 2, value: 90_000, expected: 90_000 });
});

test("rollback returns the columns as they were", () => {
  const columns = toColumns(deals);
  const before = structuredClone(columns);
  const next = moveCard(columns, 1, "Won", 0, today);
  expect(next).not.toEqual(columns);
  expect(columns).toEqual(before); // untouched, so putting it back undoes the move
  expect(moveCard(columns, 999, "Won", 0, today)).toBe(columns);
});
