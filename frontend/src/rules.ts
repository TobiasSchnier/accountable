/** The few rules the screen needs without asking the server. The server applies them for real. */

export const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"] as const;
export type Stage = (typeof STAGES)[number];

export const OPEN_STAGES: Stage[] = ["New", "Qualified", "Proposal", "Negotiation"];

export const PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 20,
  Proposal: 40,
  Negotiation: 60,
  Won: 100,
  Lost: 0,
};

export const STATUSES = ["Lead", "Qualified", "Customer"] as const;
export type Status = (typeof STATUSES)[number];

export const LOGGED_TYPES = ["note", "call", "email"] as const;
export type LoggedType = (typeof LOGGED_TYPES)[number];
export type ActivityType = LoggedType | "stage_change";

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

/** Open, with a close date before today. Dates are ISO strings, so they compare as text. */
export function isLate(deal: { stage: Stage; close_date: string | null }, today: string): boolean {
  return isOpen(deal.stage) && deal.close_date !== null && deal.close_date < today;
}

/** A follow-up not done, dated before today. */
export function isOverdue(activity: { follow_up_date: string | null; done: boolean }, today: string): boolean {
  return !activity.done && activity.follow_up_date !== null && activity.follow_up_date < today;
}

export function expectedRevenue(deal: { value: number; probability: number }): number {
  return (deal.value * deal.probability) / 100;
}

export type Totals = { count: number; value: number; expected: number };

export function totals(deals: { value: number; probability: number }[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: deals.reduce((sum, d) => sum + expectedRevenue(d), 0),
  };
}

/** Totals of the open deals only, as the board's summary shows them. */
export function openTotals(deals: { stage: Stage; value: number; probability: number }[]): Totals {
  return totals(deals.filter((d) => isOpen(d.stage)));
}
