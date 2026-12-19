import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";

const box = (page: Page) => page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });

test("an organization, a contact and a deal are each found by part of the name, in another case", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("HALDEN");
  await expect(results(page).getByRole("group").first()).toContainText("Organizations");
  await expect(results(page).getByRole("option", { name: /^Halden Logistics/ })).toBeVisible();
  await expect(results(page).locator("strong").first()).toHaveText("Halden");

  await box(page).fill("mara lind");
  await expect(results(page).getByRole("option", { name: /^Mara Lindqvist/ })).toContainText("Halden Logistics");

  await box(page).fill("PLANNING PIL");
  await results(page)
    .getByRole("option", { name: /^Route planning pilot/ })
    .click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Route planning pilot");
  await expect(box(page)).toHaveValue("");
});

test("a record opens with the keyboard", async ({ page }) => {
  await page.goto("/deals");
  await box(page).fill("copperline");
  await expect(results(page).getByRole("option").first()).toHaveAttribute("aria-selected", "true");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { level: 1, name: "Copperline Freight" })).toBeVisible();
});

test("Ctrl+K puts the cursor in the search box", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(box(page)).toBeFocused();
  await page.keyboard.type("nothing like this");
  await expect(results(page)).toContainText('Nothing matches "nothing like this".');
  await page.keyboard.press("Escape");
  await expect(results(page)).toHaveCount(0);
});
