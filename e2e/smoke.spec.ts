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

test("back and refresh work on every address", async ({ page }) => {
  const addresses: { path: string; heading: RegExp }[] = SECTIONS.map((s) => ({
    path: s.path,
    heading: new RegExp(`^${s.label}`),
  }));
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Halden Logistics" }).click();
  addresses.push({ path: new URL(page.url()).pathname, heading: /Halden Logistics/ });
  await page.goto("/contacts");
  await page.getByRole("link", { name: "Mara Lindqvist" }).click();
  addresses.push({ path: new URL(page.url()).pathname, heading: /Mara Lindqvist/ });
  await page.goto("/deals");
  await page.getByRole("link", { name: "Route planning pilot" }).click();
  addresses.push({ path: new URL(page.url()).pathname, heading: /Route planning pilot/ });
  addresses.push({ path: "/contacts?status=Customer", heading: /^Contacts/ });
  addresses.push({ path: "/no-such-page", heading: /not found/i });

  await page.goto("/");
  let previous = "/";
  for (const { path, heading } of addresses) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await page.goBack();
    await expect(page).toHaveURL(previous);
    await page.goForward();
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    previous = path;
  }
});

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
