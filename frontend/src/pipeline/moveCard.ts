import { PROBABILITY, STAGES, isLate, isOpen, openTotals, totals, type Stage, type Totals } from "../rules";

/** What the board needs to know about a deal to move it and add it up. */
export type CardLike = {
  id: number;
  stage: Stage;
  value: number;
  probability: number;
  close_date: string | null;
  is_late: boolean;
  position: number;
};

export type Columns<T extends CardLike> = Record<Stage, T[]>;

/** Splits the deals into the six columns, each in card order. */
export function toColumns<T extends CardLike>(deals: T[]): Columns<T> {
  const columns = Object.fromEntries(STAGES.map((s) => [s, [] as T[]])) as Columns<T>;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return columns;
}

export function findStage<T extends CardLike>(columns: Columns<T>, id: number): Stage | undefined {
  return STAGES.find((stage) => columns[stage].some((card) => card.id === id));
}

/**
 * Applies a drop: takes the card out of its column and puts it at `index` in `toStage`'s
 * column, counted without the card itself. A change of stage applies the stage rules the
 * server will apply. Returns new columns and leaves the given ones untouched, so they can be
 * put back if saving fails.
 */
export function moveCard<T extends CardLike>(
  columns: Columns<T>,
  id: number,
  toStage: Stage,
  index: number,
  today: string,
): Columns<T> {
  const fromStage = findStage(columns, id);
  if (!fromStage) return columns;
  const card = columns[fromStage].find((c) => c.id === id)!;

  let moved: T = card;
  if (fromStage !== toStage) {
    const closeDate = !isOpen(toStage) ? today : !isOpen(fromStage) ? null : card.close_date;
    moved = { ...card, stage: toStage, probability: PROBABILITY[toStage], close_date: closeDate };
    moved.is_late = isLate(moved, today);
  }

  const next = { ...columns, [fromStage]: columns[fromStage].filter((c) => c.id !== id) };
  const target = [...next[toStage]];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, moved);
  next[toStage] = target.map((c, position) => (c.position === position ? c : { ...c, position }));
  if (fromStage !== toStage) {
    next[fromStage] = next[fromStage].map((c, position) => (c.position === position ? c : { ...c, position }));
  }
  return next;
}

export function columnTotals(cards: CardLike[]): Totals {
  return totals(cards);
}

/** The open deals' count, value and expected revenue, for the summary above the board. */
export function boardTotals<T extends CardLike>(columns: Columns<T>): Totals {
  return openTotals(STAGES.flatMap((stage) => columns[stage]));
}
