import { test, expect, type Locator, type Page } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";
const DARK_MUTED = "rgb(143, 166, 173)"; // #8FA6AD

const modeSwitch = (page: Page) => page.getByRole("switch", { name: "Dark mode" });
const background = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);
const pageBackground = (page: Page) => background(page.locator("body"));

async function openSection(page: Page, label: string) {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: label }).click();
  await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
}

/** Checks the page and a panel on it are in dark colors, and the switch still shows dark mode. */
async function expectDark(page: Page, panel: Locator) {
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  expect(await background(page.locator("aside"))).toBe(BLACK);
  expect(await background(panel)).toBe(BLACK);
  await expect(modeSwitch(page)).toBeChecked();
}

test("starts in light mode", async ({ page }) => {
  await page.goto("/");
  await expect(modeSwitch(page)).not.toBeChecked();
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the switch turns every section dark", async ({ page }) => {
  await page.goto("/");
  await modeSwitch(page).click();

  const revenuePanel = page.locator("section").filter({ has: page.getByRole("heading", { name: "Revenue won" }) });
  await expectDark(page, revenuePanel);
  const axisLabel = page.getByTestId("revenue-chart").locator(".recharts-cartesian-axis-tick-value").first();
  expect(await axisLabel.evaluate((el) => getComputedStyle(el).fill)).toBe(DARK_MUTED);

  for (const label of ["Organizations", "Contacts", "Deals"]) {
    await openSection(page, label);
    await expectDark(page, page.locator("table").locator(".."));
  }

  await openSection(page, "Pipeline");
  await expectDark(page, page.getByTestId("column-cards").first().locator(":scope > *").first());

  await openSection(page, "Deals");
  await page.getByRole("link", { name: "Route planning pilot" }).click();
  await expectDark(page, page.locator("section").filter({ has: page.getByRole("heading", { name: "Details" }) }));

  await page.getByRole("button", { name: "Edit" }).click();
  expect(await background(page.getByRole("dialog"))).toBe(BLACK);
  await page.getByRole("button", { name: "Cancel" }).click();

  await page.getByRole("button", { name: "Delete deal" }).click();
  expect(await background(page.getByRole("alertdialog"))).toBe(BLACK);
  await page.getByRole("button", { name: "Cancel" }).click();
});

test("dark mode is remembered after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  await modeSwitch(page).click();
  await page.reload();
  await expect(modeSwitch(page)).toBeChecked();
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});

test("the saved mode is applied before the app's code runs", async ({ page, allowProblem }) => {
  await page.goto("/");
  await modeSwitch(page).click();

  allowProblem(/Failed to load resource/);
  await page.route("**/src/main.tsx*", (route) => route.abort());
  await page.reload();

  await expect(page.locator("#root")).toBeEmpty();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
});

test("turning the switch off brings light mode back, also after a reload", async ({ page }) => {
  await page.goto("/");
  await modeSwitch(page).click();
  await modeSwitch(page).click();
  await expect(modeSwitch(page)).not.toBeChecked();
  await page.reload();
  await expect(modeSwitch(page)).not.toBeChecked();
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
});

test("the switch can be reached with Tab and toggled with Space", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  for (let i = 0; i < 10 && !(await modeSwitch(page).evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Tab");
  }
  await expect(modeSwitch(page)).toBeFocused();
  await page.keyboard.press("Space");
  await expect(modeSwitch(page)).toBeChecked();
  expect(await pageBackground(page)).toBe(DARK_PAGE);
});
