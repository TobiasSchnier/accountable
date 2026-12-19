import { formatDate } from "./format";

/** Someone who signed in, as the API shows them on the records they added or changed. */
export type Person = { id: string; name: string; initials: string };

/** The signed-in person, from GET /api/me. */
export type Me = Person & { email: string };

/** Who added and last changed a record. Nobody for the sample data, and nobody changed it until its first change. */
export type Authored = {
  created_at: string;
  created_by: Person | null;
  updated_at: string;
  updated_by: Person | null;
};

export function addedByName(person: Person | null): string {
  return person?.name ?? "Sample data";
}

/** Such as "Dana Ortiz · 13.12.2026". */
export function authorLine(person: Person | null, when: string): string {
  return `${addedByName(person)} · ${formatDate(when)}`;
}

/** The Added row, and the Last changed row once the record has been changed after it was added. */
export function authorRows(record: Authored): [label: string, value: string][] {
  const added: [string, string] = ["Added", authorLine(record.created_by, record.created_at)];
  if (!record.updated_by) return [added];
  return [added, ["Last changed", authorLine(record.updated_by, record.updated_at)]];
}
