import { test, expect, apiCreate, detail, fillForm, save, signInAs, todayText, uniqueName } from "./fixtures";

test("Dana adds an organization and Sam edits it: the page shows both", async ({ page }) => {
  const name = uniqueName("Authored Org");
  const organization = await apiCreate(page, "/organizations", { name });
  await page.goto(`/organizations/${organization.id}`);
  await expect(detail(page, "Added")).toHaveText(`Dana Ortiz · ${todayText()}`);
  await expect(detail(page, "Last changed")).toHaveCount(0);

  await signInAs(page, "sam");
  await expect(page.getByLabel("Sam Lee")).toHaveText("SL");
  await page.getByRole("button", { name: "Edit" }).click();
  await fillForm(page, { Industry: "Logistics" });
  await save(page);

  await expect(detail(page, "Added")).toHaveText(`Dana Ortiz · ${todayText()}`);
  await expect(detail(page, "Last changed")).toHaveText(`Sam Lee · ${todayText()}`);
});

test("Sam's logged call shows his name on the timeline", async ({ page }) => {
  const contact = await apiCreate(page, "/contacts", { name: uniqueName("Callee") });
  await page.goto(`/contacts/${contact.id}`);
  await signInAs(page, "sam");
  await page.getByRole("button", { name: "Log call" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Description").fill("Talked about the renewal.");
  await dialog.getByLabel("Description").press("ControlOrMeta+Enter");
  await expect(dialog).toHaveCount(0);
  const entry = page.getByRole("listitem").filter({ hasText: "Talked about the renewal." });
  await expect(entry).toContainText(`${todayText()}`);
  await expect(entry).toContainText("· Sam Lee");
});

test("a sample record shows Sample data as who added it", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("link", { name: "Halden Logistics" }).click();
  await expect(detail(page, "Added")).toHaveText(/^Sample data · \d\d\.\d\d\.\d{4}$/);
  await page.goto("/");
  const entries = page.getByTestId("recent-activity").getByRole("listitem");
  await expect(entries.filter({ hasText: "· Sample data" }).first()).toBeVisible();
});
