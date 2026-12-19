import { test, expect, signedOut, type Locator, type Page } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)"; // #F0F4F5
const DARK_PAGE = "rgb(4, 35, 46)"; // #04232E
const BLACK = "rgb(0, 0, 0)";
const DARK_MUTED = "rgb(143, 166, 173)"; // #8FA6AD

const background = (locator: Locator) => locator.evaluate((el) => getComputedStyle(el).backgroundColor);
const pageBackground = (page: Page) => background(page.locator("body"));

async function chooseTheme(page: Page, label: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: "Dana Ortiz" }).click();
  await page.getByRole("menuitemradio", { name: label }).click();
}

async function expectChosen(page: Page, label: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: "Dana Ortiz" }).click();
  await expect(page.getByRole("menuitemradio", { name: label })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
}

async function openSection(page: Page, label: string) {
  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: label }).click();
  await expect(page.getByRole("heading", { level: 1, name: label })).toBeVisible();
}

/** Checks the page and a panel on it are in dark colors. */
async function expectDark(page: Page, panel: Locator) {
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  expect(await background(page.locator("aside"))).toBe(BLACK);
  expect(await background(panel)).toBe(BLACK);
}

test("it starts on System and follows the device's light and dark setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expectChosen(page, "System");
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await pageBackground(page)).toBe(DARK_PAGE);

  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test.describe("signed out", () => {
  test.use(signedOut);

  test("the sign-in screen follows the device too", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    expect(await pageBackground(page)).toBe(DARK_PAGE);
  });
});

test("Dark turns every section dark, whatever the device says", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await chooseTheme(page, "Dark");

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

  await page.getByRole("button", { name: "Dana Ortiz" }).click();
  expect(await background(page.getByRole("menu", { name: "User menu" }))).toBe(BLACK);
  await page.keyboard.press("Escape");

  await page.getByRole("combobox", { name: "Search organizations, contacts and deals" }).fill("halden");
  expect(await background(page.getByRole("listbox", { name: "Search results" }))).toBe(BLACK);
});

test("Dark stays after a reload, and Light brings light back", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/pipeline");
  await chooseTheme(page, "Dark");
  await page.reload();
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  await expectChosen(page, "Dark");

  await page.emulateMedia({ colorScheme: "dark" });
  await chooseTheme(page, "Light");
  await page.reload();
  expect(await pageBackground(page)).toBe(LIGHT_PAGE);
  await expectChosen(page, "Light");
});

test("the theme applies before the app's code runs", async ({ page, allowProblem }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await chooseTheme(page, "Dark");

  allowProblem(/Failed to load resource/);
  await page.route("**/src/main.tsx*", (route) => route.abort());
  await page.reload();

  await expect(page.locator("#root")).toBeEmpty();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await page.locator("html").evaluate((el) => getComputedStyle(el).colorScheme)).toBe("dark");
});

test("System is worked out before the app's code runs too", async ({ page, allowProblem }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  allowProblem(/Failed to load resource/);
  await page.route("**/src/main.tsx*", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("a dark choice saved before the user menu existed is kept", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.addInitScript(() => {
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("accountable-mode", "dark");
      sessionStorage.setItem("seeded", "yes");
    }
  });
  await page.goto("/");
  expect(await pageBackground(page)).toBe(DARK_PAGE);
  await expectChosen(page, "Dark");
});
