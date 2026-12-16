import type { Page } from "@playwright/test";
import { test, expect, apiCreate, dragTo, euros, fillForm, row, save, todayText, uniqueName } from "./fixtures";

const column = (page: Page, stage: string) => page.locator(`section[data-stage="${stage}"]`);
const card = (page: Page, name: string) => page.locator("[data-deal-id]", { hasText: name });
const cardNames = (page: Page, stage: string) =>
  column(page, stage).locator("[data-deal-id] > div:nth-child(2)").allInnerTexts();
const amount = async (page: Page, testId: string, stage?: string) =>
  euros(await (stage ? column(page, stage) : page).getByTestId(testId).innerText());

async function makeDeal(page: Page, stage: string, value = 10_000, withContact = false) {
  const org = await apiCreate(page, "/organizations", { name: uniqueName("Board Org") });
  const contact = withContact
    ? await apiCreate(page, "/contacts", { name: uniqueName("Board Person"), organization_id: org.id })
    : null;
  const deal = await apiCreate(page, "/deals", {
    name: uniqueName(`${stage} card`),
    organization_id: org.id,
    contact_id: contact?.id ?? null,
    stage,
    value,
    close_date: "2027-03-01",
  });
  return { deal, contact };
}

async function drag(page: Page, name: string, toStage: string, where: "top" | "center" | "bottom" = "top") {
  await card(page, name).scrollIntoViewIfNeeded();
  await dragTo(page, card(page, name), column(page, toStage).getByTestId("column-cards"), where);
}

test("drag a card to another column: stage, probability and totals change at once and after a reload", async ({
  page,
}) => {
  const { deal } = await makeDeal(page, "Proposal", 10_000);
  await page.goto("/pipeline");
  await expect(card(page, deal.name)).toBeVisible();
  const before = {
    proposal: await amount(page, "column-value", "Proposal"),
    negotiation: await amount(page, "column-value", "Negotiation"),
    negotiationExpected: await amount(page, "column-expected", "Negotiation"),
    boardValue: await amount(page, "board-value"),
    boardExpected: await amount(page, "board-expected"),
  };

  await drag(page, deal.name, "Negotiation");
  await expect(column(page, "Negotiation").locator("[data-deal-id]", { hasText: deal.name })).toBeVisible();
  await expect(card(page, deal.name)).toContainText("60%");
  expect(await amount(page, "column-value", "Proposal")).toBe(before.proposal - 10_000);
  expect(await amount(page, "column-value", "Negotiation")).toBe(before.negotiation + 10_000);
  expect(await amount(page, "column-expected", "Negotiation")).toBe(before.negotiationExpected + 6_000);
  expect(await amount(page, "board-value")).toBe(before.boardValue);
  expect(await amount(page, "board-expected")).toBe(before.boardExpected + 2_000);
  await expect(page.getByText(`${deal.name} moved from Proposal to Negotiation.`)).toBeVisible();

  await page.goto("/deals");
  await page.getByRole("searchbox").fill(deal.name);
  await expect(row(page, deal.name)).toContainText("Negotiation");
  await expect(row(page, deal.name)).toContainText("60%");
  await page.reload();
  await page.getByRole("searchbox").fill(deal.name);
  await expect(row(page, deal.name)).toContainText("Negotiation");
});

test("drag higher and lower within a column, and the order holds after a reload", async ({ page }) => {
  const { deal: first } = await makeDeal(page, "Qualified");
  const { deal: second } = await makeDeal(page, "Qualified");
  await page.goto("/pipeline");
  await expect(card(page, second.name)).toBeVisible();
  let names = await cardNames(page, "Qualified");
  expect(names.slice(-2)).toEqual([first.name, second.name]);

  await card(page, first.name).scrollIntoViewIfNeeded();
  await dragTo(page, card(page, second.name), card(page, first.name), "top");
  await expect.poll(async () => (await cardNames(page, "Qualified")).slice(-2)).toEqual([second.name, first.name]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(card(page, second.name)).toBeVisible();
  names = await cardNames(page, "Qualified");
  expect(names.slice(-2)).toEqual([second.name, first.name]);

  await card(page, first.name).scrollIntoViewIfNeeded();
  await dragTo(page, card(page, second.name), card(page, first.name), "bottom");
  await expect.poll(async () => (await cardNames(page, "Qualified")).slice(-2)).toEqual([first.name, second.name]);
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(card(page, second.name)).toBeVisible();
  expect((await cardNames(page, "Qualified")).slice(-2)).toEqual([first.name, second.name]);
});

test("dropping in Won sets today's date and the contact becomes a customer", async ({ page }) => {
  const { deal, contact } = await makeDeal(page, "Negotiation", 20_000, true);
  await page.goto("/pipeline");
  await drag(page, deal.name, "Won");
  await expect(column(page, "Won").locator("[data-deal-id]", { hasText: deal.name })).toContainText(todayText());
  await expect(card(page, deal.name)).toContainText("100%");
  await expect(page.getByText(`${contact!.name} is now a customer.`)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.goto(`/contacts/${contact!.id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Customer");
});

test("dropping in Lost sets today's date", async ({ page }) => {
  const { deal } = await makeDeal(page, "Proposal");
  await page.goto("/pipeline");
  await drag(page, deal.name, "Lost");
  await expect(column(page, "Lost").locator("[data-deal-id]", { hasText: deal.name })).toContainText(todayText());
  await expect(card(page, deal.name)).toContainText("0%");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(column(page, "Lost").locator("[data-deal-id]", { hasText: deal.name })).toContainText(todayText());
});

test("a card held in the gap between two columns stays where it was, and the board doesn't scroll", async ({
  page,
}) => {
  const { deal } = await makeDeal(page, "Negotiation");
  await page.goto("/pipeline");
  await card(page, deal.name).scrollIntoViewIfNeeded();
  const scrollLeft = () =>
    page
      .locator("section[data-stage]")
      .first()
      .evaluate((el) => el.closest("[class*=boardScroll]")!.scrollLeft);
  const from = (await card(page, deal.name).boundingBox())!;
  const won = (await column(page, "Won").getByTestId("column-cards").boundingBox())!;
  const lost = (await column(page, "Lost").boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 4, from.y + from.height / 2 + 4, { steps: 4 });
  await page.mouse.move(won.x + won.width / 2, won.y + 4, { steps: 20 });
  await expect(column(page, "Won").getByTestId("drop-slot")).toBeVisible();
  // The gap between Won and Lost, where the card used to flip between them until the page crashed.
  const gap = won.x + won.width + (lost.x - won.x - won.width) / 2;
  await page.mouse.move(gap, won.y + 4, { steps: 6 });
  await page.waitForTimeout(300);
  await page.mouse.up();
  await expect(column(page, "Won").locator("[data-deal-id]", { hasText: deal.name })).toContainText(todayText());
  expect(await scrollLeft()).toBe(0);
});

test("a deal added in a column starts at that stage, at the bottom", async ({ page }) => {
  const name = uniqueName("Added in Proposal");
  await page.goto("/pipeline");
  const count = Number(await column(page, "Proposal").getByTestId("column-count").innerText());
  await page.getByRole("button", { name: "Add deal in Proposal" }).click();
  await expect(page.getByRole("dialog").getByLabel("Stage")).toHaveValue("Proposal");
  await fillForm(page, { Name: name, Organization: "Kestrel Software", "Value (€)": "15000" });
  await save(page);
  await expect(column(page, "Proposal").getByTestId("column-count")).toHaveText(String(count + 1));
  expect((await cardNames(page, "Proposal")).at(-1)).toBe(name);
  await expect(card(page, name)).toContainText("40%");
});

test("late cards stand out", async ({ page }) => {
  await page.goto("/pipeline");
  const late = card(page, "Claims workflow");
  await expect(late).toContainText("Late");
  await expect(late).not.toContainText("40%");
  expect(await late.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(253, 236, 240)");
  const onTime = card(page, "Patient portal");
  expect(await onTime.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
});

test("a click opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Patient portal").click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Patient portal");
});

test("a keyboard move works", async ({ page }) => {
  const { deal } = await makeDeal(page, "New", 5_000);
  await page.goto("/pipeline");
  await card(page, deal.name).scrollIntoViewIfNeeded();
  await card(page, deal.name).focus();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("drop-slot")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expect(column(page, "Qualified").locator("[data-deal-id]", { hasText: deal.name })).toBeVisible();
  await expect(page.getByText(`${deal.name} moved from New to Qualified.`)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(column(page, "Qualified").locator("[data-deal-id]", { hasText: deal.name })).toBeVisible();

  await card(page, deal.name).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`/deals/${deal.id}`);
});

test("if saving a move fails, the card goes back and an error says so", async ({ page, allowProblem }) => {
  allowProblem(/status of 500/);
  const { deal } = await makeDeal(page, "Proposal", 7_000);
  await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, body: "{}" }));
  await page.goto("/pipeline");
  await expect(card(page, deal.name)).toBeVisible();
  const proposal = await amount(page, "column-value", "Proposal");
  await drag(page, deal.name, "Negotiation");
  await expect(page.getByText(`Couldn't move ${deal.name}. It's back where it was.`)).toBeVisible();
  await expect(column(page, "Proposal").locator("[data-deal-id]", { hasText: deal.name })).toBeVisible();
  expect(await amount(page, "column-value", "Proposal")).toBe(proposal);
  await expect(card(page, deal.name)).toContainText("40%");
});
