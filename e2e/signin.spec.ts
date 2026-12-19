import { test, expect, signedOut } from "./fixtures";

test.use(signedOut);

const ADDRESSES = ["/", "/pipeline", "/deals", "/contacts", "/organizations", "/deals/1", "/no-such-page"];

test("signed out, every address shows the sign-in screen with no sidebar", async ({ page }) => {
  for (const address of ADDRESSES) {
    await page.goto(address);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Sections" })).toHaveCount(0);
    await expect(page.getByText("Local sign-in. Use dana@accountable.example")).toBeVisible();
  }
});

test("a wrong password says so", async ({ page, allowProblem }) => {
  // Chrome logs the 400 that the stand-in, like Supabase, answers a wrong password with.
  allowProblem(/status of 400/);
  await page.goto("/");
  await page.getByLabel("Email").fill("dana@accountable.example");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toHaveText("That email and password don't match.");
});

test("signing in as Dana opens the address asked for, and a refresh keeps her signed in", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByLabel("Email").fill("dana@accountable.example");
  await page.getByLabel("Password").fill("accountable");
  await page.getByLabel("Password").press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();
  await expect(page.getByLabel("Dana Ortiz")).toHaveText("DO");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();
});

test("the API refuses requests with no token", async ({ page }) => {
  for (const path of ["/api/organizations", "/api/me", "/api/dashboard", "/api/no-such-thing"]) {
    const response = await page.request.get(path);
    expect(response.status(), path).toBe(401);
    expect(await response.json()).toEqual({ detail: "Sign in to continue." });
  }
  expect((await page.request.post("/api/organizations", { data: { name: "Sneaky" } })).status()).toBe(401);
});
