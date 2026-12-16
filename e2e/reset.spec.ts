import { execFileSync } from "node:child_process";
import { test, expect, apiCreate, uniqueName } from "./fixtures";

test("running the seed after changes brings the sample data back", async ({ page }) => {
  const name = uniqueName("Made before the reset");
  await apiCreate(page, "/organizations", { name });
  const halden = (await (await page.request.get("/api/organizations")).json()).find(
    (o: { name: string }) => o.name === "Halden Logistics",
  );
  expect((await page.request.delete(`/api/organizations/${halden.id}`)).status()).toBe(204);

  await page.goto("/organizations");
  await expect(page.getByText(name)).toBeVisible();
  await expect(page.getByText("Halden Logistics", { exact: true })).toHaveCount(0);

  const output = execFileSync("uv", ["run", "python", "-m", "backend.seed"], {
    env: { ...process.env, ACCOUNTABLE_DB: "e2e/.data/e2e.db" },
    encoding: "utf8",
  });
  expect(output).toContain("Sample data loaded");

  await page.reload();
  await expect(page.getByText("Halden Logistics", { exact: true })).toBeVisible();
  await expect(page.getByText(name)).toHaveCount(0);
  await expect(page.getByText("25 organizations")).toBeVisible();
  const counts = await Promise.all(
    ["organizations", "contacts", "deals"].map(
      async (kind) => (await (await page.request.get(`/api/${kind}`)).json()).length,
    ),
  );
  expect(counts).toEqual([25, 75, 60]);
});
