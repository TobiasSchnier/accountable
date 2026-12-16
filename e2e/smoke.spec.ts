import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const SECTIONS = [
  { label: "Organizations", path: "/organizations", sample: "Halden Logistics" },
  { label: "Contacts", path: "/contacts", sample: "Mara Lindqvist" },
  { label: "Deals", path: "/deals", sample: "Route planning pilot" },
  { label: "Pipeline", path: "/pipeline", sample: "Route planning pilot" },
  { label: "Dashboard", path: "/", sample: "Send revised quote" },
];

test("opens on the dashboard with sample data, and every nav link opens its section with records", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expect(page.getByTestId("recent-activity").locator("li")).toHaveCount(10);
  for (const { label, path, sample } of SECTIONS) {
    await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: label }).click();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
    await expect(page.getByText(sample, { exact: true }).first()).toBeVisible();
  }
});

/** Opens the address from another page, then checks that refresh, back and forward each keep the right page. */
async function expectBackAndRefresh(page: Page, path: string, heading: RegExp) {
  const pageTitle = page.getByRole("heading", { level: 1 });
  const start = path === "/" ? "/pipeline" : "/";
  await page.goto(start);
  await expect(pageTitle).toBeVisible();

  await page.goto(path);
  await expect(pageTitle).toHaveText(heading);
  await page.reload();
  await expect(pageTitle).toHaveText(heading);
  await page.goBack();
  await expect(page).toHaveURL(start);
  await page.goForward();
  await expect(page).toHaveURL(path);
  await expect(pageTitle).toHaveText(heading);
}

// One test per address: together they make about 40 full page loads, too many for one test's time limit on CI.
const ADDRESSES = [
  ...SECTIONS.map(({ label, path }) => ({ path, heading: new RegExp(`^${label}`) })),
  { path: "/contacts?status=Customer", heading: /^Contacts/ },
  { path: "/no-such-page", heading: /not found/i },
];

for (const { path, heading } of ADDRESSES) {
  test(`back and refresh work on ${path}`, async ({ page }) => {
    await expectBackAndRefresh(page, path, heading);
  });
}

const RECORD_PAGES = [
  { list: "/organizations", name: "Halden Logistics" },
  { list: "/contacts", name: "Mara Lindqvist" },
  { list: "/deals", name: "Route planning pilot" },
];

for (const { list, name } of RECORD_PAGES) {
  test(`back and refresh work on the record page of ${name}`, async ({ page }) => {
    await page.goto(list);
    await page.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(name));
    await expectBackAndRefresh(page, new URL(page.url()).pathname, new RegExp(name));
  });
}

test("the brand fonts load", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return Array.from(document.fonts)
      .filter((f) => f.status === "loaded")
      .map((f) => f.family.replace(/"/g, ""));
  });
  for (const family of ["Instrument Sans", "Instrument Serif", "JetBrains Mono"]) expect(loaded).toContain(family);
  const used = await page.evaluate(() => ({
    body: getComputedStyle(document.body).fontFamily,
    heading: getComputedStyle(document.querySelector("h1")!).fontFamily,
  }));
  expect(used.body).toContain("Instrument Sans");
  expect(used.heading).toContain("Instrument Sans");
});
