import { addedByName, authorLine, authorRows, type Person } from "./people";

const dana: Person = { id: "dana", name: "Dana Ortiz", initials: "DO" };
const sam: Person = { id: "sam", name: "Sam Lee", initials: "SL" };

test("a person is shown by name, and nobody as Sample data", () => {
  expect(addedByName(dana)).toBe("Dana Ortiz");
  expect(addedByName(null)).toBe("Sample data");
});

test("the line gives the name and the date, day first", () => {
  expect(authorLine(dana, "2026-12-13T14:30:00")).toBe("Dana Ortiz · 13.12.2026");
  expect(authorLine(null, "2026-12-01T08:00:00")).toBe("Sample data · 01.12.2026");
});

test("a record shows Added, and Last changed only once it has been changed", () => {
  const added = { created_at: "2026-12-13T10:00:00", created_by: dana, updated_at: "2026-12-13T10:00:00" };
  expect(authorRows({ ...added, updated_by: null })).toEqual([["Added", "Dana Ortiz · 13.12.2026"]]);
  expect(authorRows({ ...added, updated_by: sam, updated_at: "2026-12-15T09:00:00" })).toEqual([
    ["Added", "Dana Ortiz · 13.12.2026"],
    ["Last changed", "Sam Lee · 15.12.2026"],
  ]);
});
