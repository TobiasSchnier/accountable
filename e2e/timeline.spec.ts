import type { Page } from "@playwright/test";
import { test, expect, fillForm, save, uniqueName } from "./fixtures";

/** Makes an organization with a contact and a deal they lead, and opens the contact. Returns the names. */
async function setUp(page: Page) {
  const org = uniqueName("Timeline Org");
  const person = uniqueName("Tim Line");
  const deal = uniqueName("Timeline deal");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await fillForm(page, { Name: org });
  await save(page);
  await page.getByRole("searchbox").fill(org);
  await page.getByRole("link", { name: org }).click();
  await page.getByRole("button", { name: "Add contact" }).click();
  await fillForm(page, { Name: person });
  await save(page);
  await page.getByRole("button", { name: "Add deal" }).click();
  await fillForm(page, { Name: deal, "Value (€)": "9000", "Main contact": person, Stage: "Proposal" });
  await save(page);
  return { org, person, deal };
}

async function log(page: Page, kind: "note" | "call" | "email", description: string, when?: string, followUp?: string) {
  await page.getByRole("button", { name: `Log ${kind}` }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading")).toHaveText(`Log ${kind}`);
  await dialog.getByLabel("Description").fill(description);
  if (when) {
    await dialog.getByLabel("When").fill(when);
    await dialog.getByLabel("When").press("Enter");
  }
  if (followUp) {
    await dialog.getByLabel("Follow-up date", { exact: false }).fill(followUp);
    await dialog.getByLabel("Follow-up date", { exact: false }).press("Enter");
  }
  await dialog.getByLabel("Description").press("ControlOrMeta+Enter");
  await expect(dialog).toHaveCount(0);
}

const entries = (page: Page) => page.locator("section", { hasText: "Timeline" }).locator("ol > li");

test("log a note, a call and an email on a contact and on a deal, newest first on both timelines", async ({ page }) => {
  const { person, deal } = await setUp(page);
  await page.getByRole("link", { name: new RegExp(person) }).click();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();

  await log(page, "note", "Contact note", "01.12.2026 09:00");
  await log(page, "call", "Contact call", "03.12.2026 10:00");
  await log(page, "email", "Contact email", "02.12.2026 11:00");
  await expect(entries(page)).toHaveText([/Contact call/, /Contact email/, /Contact note/]);

  await page.getByRole("link", { name: new RegExp(deal) }).click();
  await log(page, "note", "Deal note", "04.12.2026 09:00");
  await log(page, "call", "Deal call", "05.12.2026 09:00");
  await log(page, "email", "Deal email", "06.12.2026 09:00");
  await expect(entries(page)).toHaveText([/Deal email/, /Deal call/, /Deal note/]);
  await page.reload();
  await expect(entries(page)).toHaveText([/Deal email/, /Deal call/, /Deal note/]);

  await page.getByRole("link", { name: person }).click();
  await expect(entries(page)).toHaveText([
    /Deal email/,
    /Deal call/,
    /Deal note/,
    /Contact call/,
    /Contact email/,
    /Contact note/,
  ]);
  await expect(entries(page).filter({ hasText: "Deal call" }).getByRole("link", { name: deal })).toBeVisible();
  await expect(entries(page).filter({ hasText: "Contact call" }).getByRole("link")).toHaveCount(0);
});

test("a stage change shows as Moved from ... to ... on the deal and its contact", async ({ page }) => {
  const { person, deal } = await setUp(page);
  await page.getByRole("link", { name: new RegExp(deal) }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Stage").selectOption("Negotiation");
  await save(page);
  await expect(entries(page).first()).toHaveText(/Moved from Proposal to Negotiation/);
  await expect(entries(page).first().getByRole("button")).toHaveCount(0); // Stage changes can't be edited or deleted
  await page.getByRole("link", { name: person }).click();
  await expect(entries(page).first()).toHaveText(/Moved from Proposal to Negotiation/);
  await expect(entries(page).first().getByRole("link", { name: deal })).toBeVisible();
});

test("edit and delete an activity", async ({ page }) => {
  const { person } = await setUp(page);
  await page.getByRole("link", { name: new RegExp(person) }).click();
  await log(page, "note", "First draft");

  await entries(page).first().getByRole("button", { name: "Actions for this note" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Description")).toHaveValue("First draft");
  await dialog.getByText("Call", { exact: true }).click();
  await dialog.getByLabel("Description").fill("Second draft");
  await save(page);
  await expect(entries(page).first()).toContainText("Second draft");
  await page.reload();
  await expect(entries(page).first()).toContainText("Second draft");
  await expect(entries(page).first().getByRole("button", { name: "Actions for this call" })).toBeVisible();

  await entries(page).first().getByRole("button", { name: "Actions for this call" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(page.getByRole("alertdialog")).toContainText('"Second draft" will be deleted');
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete call" }).click();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();
});

test("mark a follow-up done and undo it", async ({ page }) => {
  const { person } = await setUp(page);
  await page.getByRole("link", { name: new RegExp(person) }).click();
  await log(page, "call", "Call back next week", undefined, "01.12.2026");
  const followUp = entries(page).first().getByRole("checkbox");
  await expect(entries(page).first()).toContainText("Follow-up 01.12.2026 · overdue");
  await expect(followUp).toHaveAttribute("aria-checked", "false");

  await followUp.click();
  await expect(followUp).toHaveAttribute("aria-checked", "true");
  await expect(entries(page).first()).toContainText("done");
  await page.reload();
  await expect(entries(page).first().getByRole("checkbox")).toHaveAttribute("aria-checked", "true");

  await entries(page).first().getByRole("checkbox").click();
  await expect(entries(page).first().getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
  await expect(entries(page).first()).toContainText("overdue");
});
