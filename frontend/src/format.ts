import { format, parseISO } from "date-fns";

/** Today's date as ISO (yyyy-MM-dd), in local time. */
export function todayISO(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

/** Reads an ISO date or date-time as a local date, never as UTC. */
export function parseDate(iso: string): Date {
  return parseISO(iso);
}

export function formatDate(iso: string | null | undefined): string {
  return iso ? format(parseDate(iso), "dd.MM.yyyy") : "";
}

export function formatDateTime(iso: string | null | undefined): string {
  return iso ? format(parseDate(iso), "dd.MM.yyyy HH:mm") : "";
}

export function formatMonth(iso: string): string {
  return format(parseDate(iso), "MMM yy");
}

const amountFormat = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export function formatAmount(value: number): string {
  const sign = value < 0 ? "-" : "";
  return `${sign}€${amountFormat.format(Math.round(Math.abs(value)))}`;
}

/** Shortens large amounts for tiles: €1.24M, €850K. */
export function formatAmountShort(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}€${trimZeros((abs / 1_000_000).toFixed(2))}M`;
  }
  if (abs >= 1_000) {
    const k = Math.round(abs / 1_000);
    return k >= 1000 ? `${sign}€1M` : `${sign}€${k}K`;
  }
  return formatAmount(value);
}

/** Drops trailing zeros from a toFixed(2) result, as in 1.50 to 1.5 and 2.00 to 2. */
function trimZeros(fixed: string): string {
  return fixed.replace(/\.?0+$/, "");
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}
