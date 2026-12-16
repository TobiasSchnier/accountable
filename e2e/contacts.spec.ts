import { test, expect, expectSortable, fillForm, row, save, uniqueName } from "./fixtures";

async function statusCount(page: import("@playwright/test").Page, status: string): Promise<number> {
  const text = await page
    .getByRole("group", { name: "Filter by status" })
    .getByRole("button", { name: new RegExp(`^${status}`) })
    .innerText();
  return Number(text.replace(/\D/g, ""));
}

test("add a lead, a qualified contact and a customer, then edit and delete, with reloads", async ({ page }) => {
  const tag = uniqueName("Tester");
  await page.goto("/contacts");
  const before = {
    Lead: await statusCount(page, "Lead"),
    Qualified: await statusCount(page, "Qualified"),
    Customer: await statusCount(page, "Customer"),
  };

  for (const status of ["Lead", "Qualified", "Customer"] as const) {
    await page.getByRole("button", { name: "New contact" }).click();
    if (status === "Lead") await expect(page.getByRole("dialog").getByLabel("Status")).toHaveValue("Lead");
    await fillForm(page, {
      Name: `${tag} ${status}`,
      Status: status,
      Email: `${status.toLowerCase()}@test.example`,
      Organization: "Halden Logistics",
    });
    await save(page);
  }
  await page.reload();
  for (const status of ["Lead", "Qualified", "Customer"] as const) {
    expect(await statusCount(page, status)).toBe(before[status] + 1);
  }
  await page.getByRole("searchbox", { name: "Search contacts" }).fill(tag.toLowerCase());
  await expect(page.locator("table tbody tr")).toHaveCount(3);
  await expect(row(page, `${tag} Customer`)).toContainText("Halden Logistics");

  await page.getByRole("button", { name: /^Qualified/ }).click();
  await expect(page.locator("table tbody tr")).toHaveCount(1);
  await expect(page.locator("table tbody tr")).toContainText(`${tag} Qualified`);
  await page.getByRole("button", { name: /^All/ }).click();

  await row(page, `${tag} Lead`)
    .getByRole("button", { name: `Edit ${tag} Lead` })
    .click();
  await fillForm(page, { Name: `${tag} Renamed`, Phone: "+49 30 123 4567" });
  await save(page);
  await page.reload();
  await page.getByRole("searchbox").fill(tag);
  await expect(row(page, `${tag} Renamed`)).toContainText("+49 30 123 4567");

  await row(page, `${tag} Renamed`)
    .getByRole("button", { name: `Delete ${tag} Renamed` })
    .click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete contact" }).click();
  await expect(page.locator("table tbody tr")).toHaveCount(2);
  await page.reload();
  await page.getByRole("searchbox").fill(tag);
  await expect(page.locator("table tbody tr")).toHaveCount(2);
});

test("a bad email is refused", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  await fillForm(page, { Name: "Someone", Email: "not an email" });
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toContainText("Enter a valid email address.");
});

test("the status filter and its counts work together with search", async ({ page }) => {
  await page.goto("/contacts");
  const all = await statusCount(page, "All");
  const counts = await Promise.all(["Lead", "Qualified", "Customer"].map((s) => statusCount(page, s)));
  expect(counts.reduce((a, b) => a + b, 0)).toBe(all);
  await expect(page.locator("table tbody tr")).toHaveCount(all);

  await page.getByRole("button", { name: /^Customer/ }).click();
  await expect(page).toHaveURL(/status=Customer/);
  await expect(page.locator("table tbody tr")).toHaveCount(counts[2]);
  const statuses = await page.locator("table tbody tr td:nth-child(6)").allInnerTexts();
  expect(new Set(statuses)).toEqual(new Set(["Customer"]));

  await page.getByRole("searchbox").fill("halden");
  const rows = page.locator("table tbody tr");
  const n = await rows.count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThan(counts[2]);
  for (const text of await rows.allInnerTexts()) expect(text).toMatch(/Halden/i);

  await page.reload();
  await expect(page.getByRole("button", { name: /^Customer/ })).toHaveAttribute("aria-pressed", "true");
});

test("sort by each column", async ({ page }) => {
  await page.goto("/contacts");
  for (const heading of ["Name", "Organization", "Job title", "Email", "Phone"]) await expectSortable(page, heading);
  await page.locator("table thead").getByRole("button", { name: "Status" }).click();
  const statuses = await page.locator("table tbody tr td:nth-child(6)").allInnerTexts();
  const order = { Lead: 0, Qualified: 1, Customer: 2 } as Record<string, number>;
  expect(statuses.map((s) => order[s])).toEqual([...statuses.map((s) => order[s])].sort());
});

test("deleting a contact keeps the deals they led, without a main contact", async ({ page }) => {
  const person = uniqueName("Leaving");
  const deal = uniqueName("Orphan deal");
  await page.goto("/organizations/1");
  await page.getByRole("button", { name: "Add contact" }).click();
  await fillForm(page, { Name: person });
  await save(page);
  await page.getByRole("button", { name: "Add deal" }).click();
  await fillForm(page, { Name: deal, "Value (€)": "4000", "Main contact": person });
  await save(page);

  await page.getByRole("link", { name: new RegExp(person) }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(person);
  await page.getByRole("button", { name: "Log call" }).click();
  await page.getByRole("dialog").getByLabel("Description").fill("Introductory call.");
  await save(page);

  await page.getByRole("button", { name: "Delete contact" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Their 1 activity and follow-ups will be deleted.");
  await expect(dialog).toContainText("The 1 deal they lead will be kept without a main contact");
  await dialog.getByRole("button", { name: "Delete contact" }).click();
  await expect(page).toHaveURL("/contacts");

  await page.goto("/deals");
  await page.getByRole("searchbox").fill(deal);
  await expect(row(page, deal)).toContainText("None");
});

test("the record page shows the organization and the deals they lead", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("searchbox").fill("Mara Lindqvist");
  await page.getByRole("link", { name: "Mara Lindqvist" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Mara Lindqvist");
  await page.getByRole("link", { name: "Halden Logistics" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Halden Logistics");
  await page.goBack();
  const deals = page
    .getByRole("region", { name: "Deals they lead" })
    .or(page.locator("section", { hasText: "Deals they lead" }));
  await expect(deals.getByRole("link", { name: /Warehouse scanners/ })).toBeVisible();
  await expect(deals.getByRole("link", { name: /Route planning pilot/ })).toBeVisible();
});
