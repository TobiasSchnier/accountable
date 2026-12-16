import {
  formatAmount,
  formatAmountShort,
  formatDate,
  formatDateTime,
  formatMonth,
  formatPercent,
  todayISO,
} from "./format";

test("dates are day first", () => {
  expect(formatDate("2026-12-13")).toBe("13.12.2026");
  expect(formatDate(null)).toBe("");
});

test("date and time are 24-hour", () => {
  expect(formatDateTime("2026-12-13T14:30:00")).toBe("13.12.2026 14:30");
  expect(formatDateTime("2026-12-13T09:05:59")).toBe("13.12.2026 09:05");
});

test("months on charts", () => {
  expect(formatMonth("2026-12-01")).toBe("Dec 26");
  expect(formatMonth("2027-01-01")).toBe("Jan 27");
});

test("amounts in whole euros with commas", () => {
  expect(formatAmount(48200)).toBe("€48,200");
  expect(formatAmount(0)).toBe("€0");
  expect(formatAmount(1759400)).toBe("€1,759,400");
  expect(formatAmount(671759.6)).toBe("€671,760");
});

test("short amounts for tiles", () => {
  expect(formatAmountShort(1_240_000)).toBe("€1.24M");
  expect(formatAmountShort(1_759_400)).toBe("€1.76M");
  expect(formatAmountShort(2_000_000)).toBe("€2M");
  expect(formatAmountShort(850_000)).toBe("€850K");
  expect(formatAmountShort(839_000)).toBe("€839K");
  expect(formatAmountShort(999_700)).toBe("€1M");
  expect(formatAmountShort(950)).toBe("€950");
  expect(formatAmountShort(0)).toBe("€0");
});

test("percent", () => {
  expect(formatPercent(40)).toBe("40%");
  expect(formatPercent(66.7)).toBe("67%");
});

test("today is the local date", () => {
  expect(todayISO(new Date(2026, 11, 13, 23, 59))).toBe("2026-12-13");
  expect(todayISO(new Date(2026, 11, 13, 0, 1))).toBe("2026-12-13");
});

describe("in a time zone west of UTC", () => {
  const original = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = "America/New_York"; // Node reads TZ again when it changes
  });
  afterAll(() => {
    process.env.TZ = original;
  });

  test("a date doesn't shift by a day", () => {
    expect(new Date(2026, 11, 13).getTimezoneOffset()).toBe(300);
    expect(new Date("2026-12-13").getDate()).toBe(12); // The trap format.ts avoids
    expect(formatDate("2026-12-13")).toBe("13.12.2026");
    expect(formatDate("2027-01-01")).toBe("01.01.2027");
    expect(formatDateTime("2026-12-13T00:30:00")).toBe("13.12.2026 00:30");
    expect(formatMonth("2026-12-01")).toBe("Dec 26");
    expect(todayISO(new Date(2026, 11, 13, 23, 30))).toBe("2026-12-13");
  });
});

test("an empty date and time shows nothing", () => {
  expect(formatDateTime(undefined)).toBe("");
  expect(formatDate(undefined)).toBe("");
});

test("negative amounts keep their sign before the euro sign", () => {
  expect(formatAmount(-48200)).toBe("-€48,200");
  expect(formatAmountShort(-1_240_000)).toBe("-€1.24M");
  expect(formatAmountShort(-850_000)).toBe("-€850K");
  expect(formatAmountShort(-999_700)).toBe("-€1M");
  expect(formatAmountShort(-950)).toBe("-€950");
});
