import { test, expect, detail, expectSortable, fillForm, row, save, todayText, uniqueName } from "./fixtures";

test("add, find, edit and delete a deal, with reloads", async ({ page }) => {
  const name = uniqueName("Forklift fleet");
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await fillForm(page, {
    Name: name,
    Organization: "Halden Logistics",
    "Main contact": "Mara Lindqvist",
    "Value (€)": "48200",
  });
  await expect(page.getByRole("dialog").getByLabel("Probability (%)")).toHaveValue("10");
  await save(page);
  await expect(page.getByText("Deal saved.")).toBeVisible();

  await page.reload();
  await page.getByRole("searchbox", { name: "Search deals" }).fill("forklift FLEET");
  await expect(row(page, name)).toContainText("Halden Logistics");
  await expect(row(page, name)).toContainText("Mara Lindqvist");
  await expect(row(page, name)).toContainText("€48,200");
  await expect(row(page, name)).toContainText("New");
  await expect(row(page, name)).toContainText("10%");

  await page.getByRole("searchbox").fill("lindqvist");
  await expect(row(page, name)).toBeVisible();

  await row(page, name)
    .getByRole("button", { name: `Edit ${name}` })
    .click();
  await fillForm(page, { "Value (€)": "52000" });
  await save(page);
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(row(page, name)).toContainText("€52,000");

  await row(page, name)
    .getByRole("button", { name: `Delete ${name}` })
    .click();
  await expect(page.getByRole("alertdialog")).toContainText("This can't be undone.");
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete deal" }).click();
  await expect(page.getByText(`No deals match "${name}".`)).toBeVisible();
  await page.reload();
  await page.getByRole("searchbox").fill(name);
  await expect(page.getByText(`No deals match "${name}".`)).toBeVisible();
});

test("sort by each column", async ({ page }) => {
  await page.goto("/deals");
  for (const heading of ["Name", "Organization", "Main contact"]) await expectSortable(page, heading);
  await expectSortable(page, "Value", "number");
  await expectSortable(page, "Probability", "number");
  await expectSortable(page, "Close date", "date");
  await page.locator("table thead").getByRole("button", { name: "Stage" }).click();
  const stages = await page.locator("table tbody tr td:nth-child(4)").allInnerTexts();
  const order = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
  expect(stages.map((s) => order.indexOf(s))).toEqual([...stages.map((s) => order.indexOf(s))].sort((a, b) => a - b));
});

test("a late deal shows the Late badge in the table", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("searchbox").fill("Claims workflow");
  const late = row(page, "Claims workflow");
  await expect(late.getByText("Late", { exact: true })).toBeVisible();
  await page.getByRole("searchbox").fill("Patient portal");
  await expect(row(page, "Patient portal").getByText("Late", { exact: true })).toHaveCount(0);
});

test("changing the stage in the form updates the probability and adds a timeline entry", async ({ page }) => {
  const name = uniqueName("Stage test");
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await fillForm(page, { Name: name, Organization: "Cobalt Freight", "Value (€)": "10000", Stage: "Proposal" });
  await save(page);
  await page.getByRole("searchbox").fill(name);
  await page.getByRole("link", { name }).click();
  await expect(page.getByText("Nothing logged yet.")).toBeVisible();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Stage").selectOption("Negotiation");
  await expect(page.getByRole("dialog").getByLabel("Probability (%)")).toHaveValue("60");
  await save(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Negotiation");
  await expect(page.getByText("Moved from Proposal to Negotiation")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Moved from Proposal to Negotiation")).toBeVisible();
  await page.goto("/deals");
  await page.getByRole("searchbox").fill(name);
  await expect(row(page, name)).toContainText("Negotiation");
  await expect(row(page, name)).toContainText("60%");
});

test("winning in the form sets today's close date and makes the contact a customer", async ({ page }) => {
  const person = uniqueName("Soon customer");
  const name = uniqueName("Big win");
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: "Add contact" }).click();
  await fillForm(page, { Name: person });
  await save(page);
  await page.getByRole("button", { name: "Add deal" }).click();
  await fillForm(page, { Name: name, "Value (€)": "30000", "Main contact": person, Stage: "Negotiation" });
  await save(page);
  await page.getByRole("link", { name: new RegExp(name) }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Stage").selectOption("Won");
  await save(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Won");
  await expect(detail(page, "Close date")).toHaveText(todayText());
  await expect(detail(page, "Probability")).toHaveText("100%");
  await expect(page.getByText("Moved from Negotiation to Won")).toBeVisible();

  await page.getByRole("link", { name: person }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Customer");
});
