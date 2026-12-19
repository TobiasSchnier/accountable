import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const TABLES = [
  { path: "/organizations", sample: "Halden Logistics" },
  { path: "/contacts", sample: "Mara Lindqvist" },
  { path: "/deals", sample: "Route planning pilot" },
];

/** The panel a table sits in, which scrolls sideways when the table doesn't fit. */
const tablePanel = (page: Page) => page.locator("table").locator("..");

const scrollsSideways = (page: Page) => tablePanel(page).evaluate((panel) => panel.scrollWidth > panel.clientWidth);

test("from 1280 wide every table fits its panel", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const { path, sample } of TABLES) {
    await page.goto(path);
    await expect(page.getByRole("link", { name: sample })).toBeVisible();
    expect(await scrollsSideways(page), path).toBe(false);
  }
});

test("below 1280 a wide table scrolls sideways to its Delete buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/deals");
  const remove = page.getByRole("button", { name: "Delete Route planning pilot" });
  await remove.scrollIntoViewIfNeeded();
  expect(await scrollsSideways(page)).toBe(true);
  await tablePanel(page).evaluate((panel) => panel.scrollTo({ left: panel.scrollWidth }));
  const button = (await remove.boundingBox())!;
  const panel = (await tablePanel(page).boundingBox())!;
  expect(button.x + button.width).toBeLessThanOrEqual(panel.x + panel.width);
});

test("phone numbers stay on one line", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/contacts");
  await expect(page.getByRole("link", { name: "Mara Lindqvist" })).toBeVisible();
  // Phone is optional, and other tests add contacts without one.
  const linesPerPhone = await page.locator("tbody td.mono").evaluateAll((cells) =>
    cells
      .filter((cell) => cell.textContent?.trim())
      .map((cell) => {
        const text = document.createRange();
        text.selectNodeContents(cell);
        return text.getClientRects().length;
      }),
  );
  expect(new Set(linesPerPhone)).toEqual(new Set([1]));
});
