import { execFileSync } from "node:child_process";
import { test as base, expect, request, type Locator, type Page } from "@playwright/test";

const APP_URL = "http://127.0.0.1:5180";
const APP_HOSTS = new Set(["127.0.0.1:5180", "localhost:5180"]);

// The key the app keeps the local stand-in's token under (frontend/src/auth/client.ts).
const TOKEN_KEY = "accountable-local-token";

const LOCAL_PEOPLE = { dana: "dana@accountable.example", sam: "sam@accountable.example" } as const;
export type LocalPerson = keyof typeof LOCAL_PEOPLE;

/** Each page's token, so `api(page)` sends the same person's token as the page. */
const tokenOf = new WeakMap<Page, string>();

/** Signs in through the stand-in's API, without the form, for a token. */
async function signInToken(who: LocalPerson, requests = request): Promise<string> {
  const context = await requests.newContext({ baseURL: APP_URL });
  const response = await context.post("/api/local-sign-in", {
    data: { email: LOCAL_PEOPLE[who], password: "accountable" },
  });
  expect(response.status(), await response.text()).toBe(200);
  const { access_token } = (await response.json()) as { access_token: string };
  await context.dispose();
  return access_token;
}

type Fixtures = {
  problems: string[];
  allowProblem: (pattern: RegExp) => void;
  /** Who the page is signed in as when it first loads: Dana unless a file says `test.use(signedOut)`. */
  signedInAs: LocalPerson | null;
};

/** For `test.use(signedOut)`: the page starts signed out. */
export const signedOut = { signedInAs: null };

/**
 * A `test` signed in as Dana, with her token in local storage before the page loads. It fails when the browser
 * console shows an error or a warning, the page throws, or a request goes anywhere but the app, so Supabase is
 * never reached.
 */
export const test = base.extend<Fixtures, { tokens: Record<LocalPerson, string> }>({
  tokens: [
    async ({ playwright }, use) => {
      await use({
        dana: await signInToken("dana", playwright.request),
        sam: await signInToken("sam", playwright.request),
      });
    },
    { scope: "worker" },
  ],
  signedInAs: ["dana", { option: true }],
  storageState: async ({ signedInAs, tokens }, use) => {
    const localStorage = signedInAs ? [{ name: TOKEN_KEY, value: tokens[signedInAs] }] : [];
    await use({ cookies: [], origins: [{ origin: APP_URL, localStorage }] });
  },
  page: async ({ page, signedInAs, tokens }, use) => {
    if (signedInAs) tokenOf.set(page, tokens[signedInAs]);
    await use(page);
  },
  allowProblem: async ({ problems }, use) => {
    await use((pattern) => {
      (problems as string[] & { allowed?: RegExp[] }).allowed ??= [];
      (problems as string[] & { allowed?: RegExp[] }).allowed!.push(pattern);
    });
  },
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") {
          problems.push(`console ${message.type()}: ${message.text()}`);
        }
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.protocol === "data:" || url.protocol === "blob:" || APP_HOSTS.has(url.host)) {
          return route.continue();
        }
        problems.push(`request outside the app: ${url.href}`);
        return route.abort();
      });
      await use(problems);
      const allowed = (problems as string[] & { allowed?: RegExp[] }).allowed ?? [];
      const unexpected = problems.filter((problem) => !allowed.some((pattern) => pattern.test(problem)));
      expect(unexpected, "console errors, page errors or outside requests").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

let counter = 0;

/** A name no other test will use, so tests don't trip over each other's records. */
export function uniqueName(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}${counter}`;
}

/** Drags with the mouse in small steps, as dnd-kit's pointer sensor needs. */
export async function dragTo(
  page: Page,
  source: Locator,
  target: Locator,
  position: "top" | "center" | "bottom" = "center",
) {
  const from = await source.boundingBox();
  if (!from) throw new Error("drag source not visible");
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 4, from.y + from.height / 2 + 4, { steps: 4 });
  const to = await target.boundingBox();
  if (!to) throw new Error("drag target not visible");
  const y = position === "top" ? to.y + 4 : position === "bottom" ? to.y + to.height - 4 : to.y + to.height / 2;
  await page.mouse.move(to.x + to.width / 2, y, { steps: 20 });
  await page.waitForTimeout(100);
  await page.mouse.move(to.x + to.width / 2, y + 1, { steps: 2 });
  await page.mouse.up();
}

/** Reads a euro amount such as "€48,200" from the screen as a number. */
export function euros(text: string | null): number {
  return Number((text ?? "").replace(/[^0-9-]/g, ""));
}

/** The text of each cell in one column of the page's table, by heading. */
export async function columnTexts(page: Page, heading: string): Promise<string[]> {
  const headings = await page.locator("table thead th").allInnerTexts();
  const index = headings.findIndex((h) => h.trim() === heading);
  if (index < 0) throw new Error(`no column "${heading}" in ${headings.join(", ")}`);
  return page.locator(`table tbody tr td:nth-child(${index + 1})`).allInnerTexts();
}

/** The row of the page's table that contains `text`. */
export function row(page: Page, text: string): Locator {
  return page.locator("table tbody tr").filter({ hasText: text });
}

/** Checks that a column sorts both ways when its heading is clicked. */
export async function expectSortable(page: Page, heading: string, kind: "text" | "number" | "date" = "text") {
  const key = (text: string): string | number => {
    const t = text.trim();
    if (kind === "number") return Number(t.replace(/[^0-9.-]/g, ""));
    if (kind === "date") {
      const m = t.match(/(\d\d)\.(\d\d)\.(\d{4})/);
      return m ? `${m[3]}-${m[2]}-${m[1]}` : "9999";
    }
    return t.toLowerCase();
  };
  const compare = (a: string | number, b: string | number) =>
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
  const button = page.locator("table thead").getByRole("button", { name: heading, exact: true });

  await button.click();
  if ((await page.locator("table thead th", { hasText: heading }).getAttribute("aria-sort")) === "descending")
    await button.click();
  await expect(page.locator("table thead th", { hasText: heading })).toHaveAttribute("aria-sort", "ascending");
  const up = (await columnTexts(page, heading)).filter((t) => t.trim() && !/^(None|No )/.test(t.trim())).map(key);
  expect(up).toEqual([...up].sort(compare));

  await button.click();
  await expect(page.locator("table thead th", { hasText: heading })).toHaveAttribute("aria-sort", "descending");
  const down = (await columnTexts(page, heading)).filter((t) => t.trim() && !/^(None|No )/.test(t.trim())).map(key);
  expect(down).toEqual([...down].sort(compare).reverse());
}

/** Fills the slide-over form's fields by label and saves it. */
export async function fillForm(page: Page, fields: Record<string, string>) {
  const form = page.getByRole("dialog");
  for (const [label, value] of Object.entries(fields)) {
    const field = form.getByLabel(label, { exact: false }).first();
    const tag = await field.evaluate((el) => el.tagName);
    if (tag === "SELECT") await field.selectOption({ label: value });
    else await field.fill(value);
  }
}

export async function save(page: Page) {
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

/** Today as the app shows it, such as 13.12.2026. */
export function todayText(): string {
  const d = new Date();
  return [d.getDate(), d.getMonth() + 1].map((n) => String(n).padStart(2, "0")).join(".") + `.${d.getFullYear()}`;
}

/** The value of a field in a record page's details panel. */
export function detail(page: Page, label: string): Locator {
  return page
    .locator("dl > div")
    .filter({ has: page.locator("dt", { hasText: new RegExp(`^${label}$`) }) })
    .locator("dd");
}

/** Signs the page in as another local person, through the API rather than the form, and reloads it. */
export async function signInAs(page: Page, who: LocalPerson) {
  const token = await signInToken(who);
  tokenOf.set(page, token);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [TOKEN_KEY, token]);
  await page.reload();
}

/** `page.request`, sending the token of whoever the page is signed in as. */
export function api(page: Page) {
  const headers = (): Record<string, string> => {
    const token = tokenOf.get(page);
    return token ? { Authorization: `Bearer ${token}` } : {};
  };
  return {
    get: (path: string) => page.request.get(`/api${path}`, { headers: headers() }),
    post: (path: string, data: unknown) => page.request.post(`/api${path}`, { data, headers: headers() }),
    delete: (path: string) => page.request.delete(`/api${path}`, { headers: headers() }),
  };
}

/** Makes records straight through the API, for tests that need a known starting point. */
export async function apiCreate<T = { id: number; name: string }>(
  page: Page,
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const response = await api(page).post(path, body);
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as T;
}

/**
 * Runs the seed on the test database, which empties it and loads the sample data again, and returns what it printed.
 * For a test that must not see the records earlier tests left.
 */
export function resetSampleData(): string {
  return execFileSync("uv", ["run", "python", "-m", "backend.seed"], {
    env: { ...process.env, ACCOUNTABLE_DB: "e2e/.data/e2e.db" },
    encoding: "utf8",
  });
}
