import { test, expect } from "./fixtures";

test("the menu works with the keyboard alone", async ({ page }) => {
  await page.goto("/");
  const initials = page.getByRole("button", { name: "Dana Ortiz" });
  await expect(initials).toHaveText("DO");
  await initials.focus();
  await page.keyboard.press("Enter");

  const menu = page.getByRole("menu", { name: "User menu" });
  await expect(menu).toContainText("Dana Ortiz");
  await expect(menu).toContainText("dana@accountable.example");
  await expect(page.getByRole("menuitemradio", { name: "Light" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(initials).toBeFocused();

  await page.keyboard.press("Space");
  await expect(page.getByRole("menuitemradio", { name: "Dark" })).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(initials).toBeFocused();
});

test("Sign out shows the sign-in screen at the same address, and the theme stays", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Dana Ortiz" }).click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();

  await page.getByRole("button", { name: "Dana Ortiz" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await expect(page).toHaveURL(/\/pipeline$/);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
