import { test, expect, expectSortable, fillForm, row, save, uniqueName } from "./fixtures";

test("add, find, edit and delete an organization, with reloads", async ({ page }) => {
  const name = uniqueName("Northwind");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await fillForm(page, { Name: name, Website: "northwind.example", Industry: "Retail", Notes: "Met at the fair." });
  await save(page);
  await expect(page.getByText("Organization saved.")).toBeVisible();

  await page.reload();
  await page.getByRole("searchbox", { name: "Search organizations" }).fill(name.toUpperCase());
  await expect(page.locator("table tbody tr")).toHaveCount(1);
  await expect(row(page, name)).toContainText("Retail");
  await expect(row(page, name).getByRole("link", { name: "northwind.example" })).toHaveAttribute(
    "href",
    "https://northwind.example",
  );

  await row(page, name)
    .getByRole("button", { name: `Edit ${name}` })
    .click();
  await fillForm(page, { Name: `${name} Ltd`, Industry: "Wholesale" });
  await save(page);
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(row(page, `${name} Ltd`)).toContainText("Wholesale");

  await row(page, name)
    .getByRole("button", { name: `Delete ${name} Ltd` })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(`Delete ${name} Ltd?`);
  await expect(dialog).toContainText("This can't be undone.");
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByText(`No organizations match "${name}".`)).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(page.getByText(`No organizations match "${name}".`)).toBeVisible();
});

test("the name is required", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toContainText("Required.");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("sort by each column", async ({ page }) => {
  await page.goto("/organizations");
  await expectSortable(page, "Name");
  await expectSortable(page, "Industry");
  await expectSortable(page, "Website");
  await expectSortable(page, "Contacts", "number");
  await expectSortable(page, "Open deals", "number");
  await expectSortable(page, "Open value", "number");
});

test("the record page shows contacts and deals, and its add buttons fill in the organization", async ({ page }) => {
  const org = uniqueName("Harbour");
  const person = uniqueName("Pat");
  const deal = uniqueName("Dock cranes");
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await fillForm(page, { Name: org });
  await save(page);
  await page.getByRole("searchbox").fill(org);
  await page.getByRole("link", { name: org }).click();
  await expect(page.getByRole("heading", { level: 1, name: org })).toBeVisible();
  await expect(page.getByText("No contacts at this organization yet.")).toBeVisible();

  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("dialog").getByLabel("Organization", { exact: false })).toHaveValue(/\d+/);
  await expect(
    page.getByRole("dialog").getByLabel("Organization", { exact: false }).locator("option:checked"),
  ).toHaveText(org);
  await fillForm(page, { Name: person, "Job title": "Harbour master" });
  await save(page);
  await expect(page.getByRole("link", { name: new RegExp(person) })).toContainText("Harbour master");

  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(
    page.getByRole("dialog").getByLabel("Organization", { exact: false }).locator("option:checked"),
  ).toHaveText(org);
  await fillForm(page, { Name: deal, "Value (€)": "25000", "Main contact": person });
  await save(page);
  await expect(page.getByRole("link", { name: new RegExp(deal) })).toContainText("€25,000");

  await page.reload();
  await expect(page.getByRole("link", { name: new RegExp(person) })).toBeVisible();
  await page.getByRole("link", { name: new RegExp(deal) }).click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(deal);
});

test("deleting an organization keeps its contacts and deletes its deals", async ({ page }) => {
  const org = uniqueName("Doomed");
  const person = uniqueName("Kept");
  const deal = uniqueName("Gone");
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
  await fillForm(page, { Name: deal, "Value (€)": "1000", "Main contact": person });
  await save(page);

  // Log an activity on the deal so the dialog has one to count.
  await page.getByRole("link", { name: new RegExp(deal) }).click();
  await page.getByRole("button", { name: "Log note" }).click();
  await page.getByRole("dialog").getByLabel("Description").fill("Kick-off booked.");
  await save(page);
  await page.getByRole("link", { name: org }).first().click();

  await page.getByRole("button", { name: "Delete organization" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Its 1 contact will be kept without an organization.");
  await expect(dialog).toContainText("Its 1 deal and their 1 activity will be deleted.");
  await dialog.getByRole("button", { name: "Delete organization" }).click();
  await expect(page).toHaveURL("/organizations");

  await page.goto("/contacts");
  await page.getByRole("searchbox").fill(person);
  await expect(row(page, person)).toContainText("No organization");
  await page.goto("/deals");
  await page.getByRole("searchbox").fill(deal);
  await expect(page.getByText(`No deals match "${deal}".`)).toBeVisible();
});
