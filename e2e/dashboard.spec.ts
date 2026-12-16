import type { Page } from "@playwright/test";
import { format, subDays, addDays, startOfMonth, subMonths } from "date-fns";
import { test, expect, apiCreate, euros, fillForm, save, uniqueName } from "./fixtures";

type Row = { stage: string; value: number; probability: number; closeDate: string | null; late: boolean };

/** Every row of the Deals list, as the list shows it. */
async function dealsList(page: Page): Promise<Row[]> {
  await page.goto("/deals");
  await expect(page.locator("table tbody tr").first()).toBeVisible();
  const headings = (await page.locator("table thead th").allInnerTexts()).map((h) => h.trim());
  const col = (name: string) => headings.indexOf(name);
  const rows = await page
    .locator("table tbody tr")
    .evaluateAll((trs) =>
      trs.map((tr) => Array.from(tr.querySelectorAll("td")).map((td) => (td as HTMLElement).innerText)),
    );
  return rows.map((cells) => {
    const date = cells[col("Close date")].match(/(\d\d)\.(\d\d)\.(\d{4})/);
    return {
      stage: cells[col("Stage")].trim(),
      value: euros(cells[col("Value")]),
      probability: Number(cells[col("Probability")].replace(/\D/g, "")),
      closeDate: date ? `${date[3]}-${date[2]}-${date[1]}` : null,
      late: cells[col("Close date")].includes("Late"),
    };
  });
}

const figure = async (page: Page, id: string) =>
  (await page.getByTestId(id).getAttribute("title")) ?? (await page.getByTestId(id).innerText());

test("the four figures match the deals list", async ({ page }) => {
  const rows = await dealsList(page);
  const open = rows.filter((r) => !["Won", "Lost"].includes(r.stage));
  const since = format(startOfMonth(subMonths(new Date(), 11)), "yyyy-MM-dd");
  const won = rows.filter((r) => r.stage === "Won" && r.closeDate !== null && r.closeDate >= since);
  const lost = rows.filter((r) => r.stage === "Lost" && r.closeDate !== null && r.closeDate >= since);
  const sum = (list: Row[], f: (r: Row) => number) => list.reduce((s, r) => s + f(r), 0);

  await page.goto("/");
  expect(euros(await figure(page, "kpi-open-value"))).toBe(sum(open, (r) => r.value));
  await expect(page.getByTestId("kpi-open-count")).toHaveText(String(open.length));
  await expect(page.getByTestId("kpi-late-count")).toHaveText(String(open.filter((r) => r.late).length));
  expect(
    Math.abs(euros(await figure(page, "kpi-expected")) - sum(open, (r) => (r.value * r.probability) / 100)),
  ).toBeLessThanOrEqual(1);
  expect(euros(await figure(page, "kpi-won-revenue"))).toBe(sum(won, (r) => r.value));
  await expect(page.getByTestId("kpi-won-count")).toHaveText(String(won.length));
  await expect(page.getByTestId("kpi-win-rate")).toHaveText(
    `${Math.round((won.length / (won.length + lost.length)) * 100)}%`,
  );
});

test("follow-ups land under Today and Overdue, and marking one done removes it", async ({ page }) => {
  const contact = await apiCreate(page, "/contacts", { name: uniqueName("Follow-up Person") });
  const today = uniqueName("Ring back today");
  const late = uniqueName("Send the price list");
  await apiCreate(page, "/activities", {
    type: "call",
    contact_id: contact.id,
    description: today,
    follow_up_date: format(new Date(), "yyyy-MM-dd"),
  });
  await apiCreate(page, "/activities", {
    type: "note",
    contact_id: contact.id,
    description: late,
    follow_up_date: format(subDays(new Date(), 3), "yyyy-MM-dd"),
  });
  await apiCreate(page, "/activities", {
    type: "note",
    contact_id: contact.id,
    description: uniqueName("Later"),
    follow_up_date: format(addDays(new Date(), 4), "yyyy-MM-dd"),
  });

  await page.goto("/");
  const group = (name: string) => page.locator(`section[data-group="${name}"]`);
  await expect(group("today")).toContainText(today);
  await expect(group("overdue")).toContainText(late);
  await expect(
    group("today").locator("li", { hasText: today }).getByRole("link", { name: contact.name }),
  ).toBeVisible();
  const before = await page.getByTestId("follow-ups-meta").innerText();

  await page.getByRole("checkbox", { name: `Mark done: ${late}` }).click();
  await expect(page.getByText("Follow-up marked done.")).toBeVisible();
  const followUps = page.locator("[data-group]");
  await expect(followUps.getByText(late)).toHaveCount(0);
  await expect(page.getByTestId("follow-ups-meta")).not.toHaveText(before);
  await page.reload();
  await expect(group("today")).toContainText(today);
  await expect(followUps.getByText(late)).toHaveCount(0);
});

test("winning a deal raises won revenue and count and adds a recent entry", async ({ page }) => {
  const org = await apiCreate(page, "/organizations", { name: uniqueName("Winning Org") });
  const deal = await apiCreate(page, "/deals", {
    name: uniqueName("Big win"),
    organization_id: org.id,
    stage: "Negotiation",
    value: 12_345,
  });
  await page.goto("/");
  const revenue = euros(await figure(page, "kpi-won-revenue"));
  const count = Number(await page.getByTestId("kpi-won-count").innerText());
  const thisMonth = euros(await page.getByTestId("revenue-this-month").innerText());

  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await fillForm(page, { Stage: "Won" });
  await save(page);

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("kpi-won-count")).toHaveText(String(count + 1));
  expect(euros(await figure(page, "kpi-won-revenue"))).toBe(revenue + 12_345);
  expect(euros(await page.getByTestId("revenue-this-month").innerText())).toBe(thisMonth + 12_345);
  const recent = page.getByTestId("recent-activity").locator("li").first();
  await expect(recent).toContainText(deal.name);
  await expect(recent).toContainText(/Moved from\s*Negotiation\W*to\s*Won/);
});

test("the charts render with values on hover, and a funnel stage opens the pipeline", async ({ page }) => {
  await page.goto("/");
  const revenue = page.getByTestId("revenue-chart");
  await expect(revenue.locator(".recharts-area-curve")).toHaveCount(1);
  await expect(revenue.locator(".recharts-xAxis-tick-labels text").first()).toHaveText(/^[A-Z][a-z]{2} \d\d$/);
  await expect(revenue.locator(".recharts-yAxis-tick-labels text").last()).toHaveText(/^€\d/);
  expect(await page.getByTestId("won-lost-chart").locator(".recharts-bar-rectangle").count()).toBeGreaterThan(10);
  await expect(page.getByTestId("funnel").locator("polygon")).toHaveCount(5);
  await expect(page.getByText(/^Revenue won per month over the last 12 months/)).toBeAttached();
  await expect(page.getByText(/^Deals won and lost per month/)).toBeAttached();
  await expect(page.getByText(/^Pipeline funnel, the value/)).toBeAttached();

  const box = (await revenue.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
  await expect(page.locator(".chart-tooltip")).toBeVisible();
  await expect(page.locator(".chart-tooltip")).toContainText("€");

  await page.getByRole("link", { name: /^Proposal: \d+ deals/ }).click();
  await expect(page).toHaveURL("/pipeline");
  await expect(page.getByRole("heading", { level: 1, name: "Pipeline" })).toBeVisible();
});
