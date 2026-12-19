import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider, createMemoryRouter, useParams } from "react-router";
import { afterEach, beforeEach, vi } from "vitest";
import type { Deal } from "../deals/queries";
import { formatDate, todayISO } from "../format";
import { STAGES, type Stage } from "../rules";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { PipelinePage } from "./PipelinePage";

const base: Deal = {
  id: 0,
  name: "",
  organization_id: 1,
  organization_name: "Acme",
  contact_id: null,
  contact_name: null,
  stage: "New",
  value: 0,
  probability: 10,
  close_date: null,
  position: 0,
  is_late: false,
  expected_revenue: 0,
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
};

const deals: Deal[] = [
  { ...base, id: 1, name: "Bakery ovens", organization_name: "Northwind", value: 8_000 },
  {
    ...base,
    id: 2,
    name: "Fleet tablets",
    contact_id: 10,
    contact_name: "Ada Acme",
    stage: "Proposal",
    value: 50_000,
    probability: 40,
    close_date: "2027-02-01",
  },
  {
    ...base,
    id: 3,
    name: "Cloud backup",
    stage: "Proposal",
    value: 120_000,
    probability: 40,
    close_date: "2026-11-20",
    is_late: true,
    position: 1,
  },
  { ...base, id: 4, name: "Website relaunch", stage: "Won", value: 30_000, probability: 100, close_date: "2026-10-01" },
  { ...base, id: 5, name: "Old printers", stage: "Lost", value: 5_000, probability: 0, close_date: "2026-09-01" },
];

const COLUMN_GAP = 300;
const CARD = { width: 260, height: 90, gap: 10, top: 100 };

/**
 * jsdom has no layout, and dnd-kit's keyboard moves look for the nearest card or column on screen.
 * This lays the board out as it looks in the browser: six columns side by side, cards stacked in each.
 */
function boardLayout(this: Element): DOMRect {
  const overlay = [this, this.parentElement].find((el) => el instanceof HTMLElement && el.style.position === "fixed");
  if (overlay instanceof HTMLElement) {
    // The card in the air sits where dnd-kit placed its overlay.
    const { left, top, width, height } = overlay.style;
    return new DOMRect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
  }
  const column = this.closest<HTMLElement>("[data-stage]");
  if (!column) return new DOMRect(0, 0, 0, 0);
  const left = STAGES.indexOf(column.dataset.stage as Stage) * COLUMN_GAP;
  if (this === column) return new DOMRect(left, 0, CARD.width, 600);
  const list = this.parentElement;
  if (list?.dataset.testid !== "column-cards") return new DOMRect(left, 0, 0, 0);
  const index = Array.from(list.children).indexOf(this);
  return new DOMRect(left, CARD.top + index * (CARD.height + CARD.gap), CARD.width, CARD.height);
}

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(boardLayout);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function DealStub() {
  return <p>Deal page {useParams().id}</p>;
}

function setup(routes: Record<string, unknown> = {}) {
  const calls = mockApi({ "GET /api/deals": deals, ...routes });
  const router = createMemoryRouter(
    [
      { path: "/pipeline", Component: PipelinePage },
      { path: "/deals/:id", Component: DealStub },
    ],
    { initialEntries: ["/pipeline"] },
  );
  renderWithClient(
    <>
      <RouterProvider router={router} />
      <Toasts />
    </>,
  );
  return { calls };
}

const column = (stage: Stage) => screen.getByRole("region", { name: stage });

/** The deal names in a column, top to bottom. */
const cardsIn = (stage: Stage) =>
  within(column(stage))
    .queryAllByRole("button", { name: /€/ })
    .map((card) => card.getAttribute("aria-label")!.split(",")[0]);

const card = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

/** The figure under one of the board totals, such as "Open value". */
const boardTotal = (label: string) => screen.getByText(label).nextElementSibling;

async function renderBoard(routes: Record<string, unknown> = {}) {
  const result = setup(routes);
  await screen.findByRole("region", { name: "New" });
  return result;
}

async function pickUpAndMove(name: string, ...keys: string[]) {
  card(name).focus();
  await userEvent.keyboard(" ");
  for (const key of keys) await userEvent.keyboard(`{${key}}`);
}

type Point = { x: number; y: number };

const nextFrame = () => act(() => new Promise((resolve) => requestAnimationFrame(resolve)));

/**
 * Presses on a card, drags it in a few steps to `to`, and lets go. Low-level pointer events, as
 * user-event's pointer API trips over the card being swapped for its drop space mid-press.
 */
async function drag(target: Element, from: Point, to: Point) {
  fireEvent.pointerDown(target, { isPrimary: true, button: 0, clientX: from.x, clientY: from.y });
  for (const t of [0.25, 0.5, 0.75, 1]) {
    const point = { clientX: from.x + (to.x - from.x) * t, clientY: from.y + (to.y - from.y) * t };
    fireEvent.pointerMove(document, point);
    await nextFrame();
  }
  fireEvent.pointerUp(document, { clientX: to.x, clientY: to.y });
  await nextFrame();
}

test("shows six columns in stage order, each with its count, value and expected revenue", async () => {
  await renderBoard();
  const names = screen.getAllByRole("region").map((region) => within(region).getByRole("heading").textContent);
  expect(names).toEqual([...STAGES]);
  const proposal = column("Proposal");
  expect(within(proposal).getByLabelText("2 deals")).toHaveTextContent("2");
  expect(proposal).toHaveTextContent("€170,000");
  expect(proposal).toHaveTextContent("€68,000 expected");
  expect(within(column("Qualified")).getByLabelText("0 deals")).toBeInTheDocument();
  expect(cardsIn("Proposal")).toEqual(["Fleet tablets", "Cloud backup"]);
});

test("the summary above the board counts only open deals", async () => {
  await renderBoard();
  expect(boardTotal("Open value")).toHaveTextContent("€178,000");
  expect(boardTotal("Expected revenue")).toHaveTextContent("€68,800");
  expect(boardTotal("Open deals")).toHaveTextContent("3");
});

test("a card shows its organization, value, contact, close date and probability", async () => {
  await renderBoard();
  const fleet = card("Fleet tablets");
  expect(fleet).toHaveAccessibleName("Fleet tablets, Acme, €50,000, Proposal");
  expect(fleet).toHaveTextContent("Ada Acme");
  expect(fleet).toHaveTextContent("01.02.2027");
  expect(fleet).toHaveTextContent("40%");
  expect(card("Bakery ovens")).toHaveTextContent("No close date");
});

test("a late card is flagged Late in place of its probability", async () => {
  await renderBoard();
  const late = card("Cloud backup");
  expect(late).toHaveAccessibleName("Cloud backup, Acme, €120,000, Proposal, late");
  expect(within(late).getByText("Late")).toBeInTheDocument();
  expect(late).not.toHaveTextContent("40%");
});

test("clicking a card opens the deal", async () => {
  await renderBoard();
  await userEvent.click(card("Fleet tablets"));
  expect(await screen.findByText("Deal page 2")).toBeInTheDocument();
});

test("Enter on a card opens the deal", async () => {
  await renderBoard();
  card("Cloud backup").focus();
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByText("Deal page 3")).toBeInTheDocument();
});

test("Space, an arrow and Space move a card to the next column and save it", async () => {
  const { calls } = await renderBoard({
    "POST /api/deals/1/move": { deal: { ...deals[0], stage: "Qualified" }, column: [1] },
  });
  await pickUpAndMove("Bakery ovens", "ArrowRight");
  await userEvent.keyboard(" ");
  expect(cardsIn("New")).toEqual([]);
  expect(cardsIn("Qualified")).toEqual(["Bakery ovens"]);
  expect(await screen.findByText("Bakery ovens moved from New to Qualified.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")).toEqual({
    method: "POST",
    path: "/api/deals/1/move",
    body: { stage: "Qualified", index: 0 },
  });
  expect(within(column("Qualified")).getByLabelText("1 deals")).toBeInTheDocument();
});

test("a card can move lower in its own column without a stage message", async () => {
  const { calls } = await renderBoard({
    "POST /api/deals/2/move": { deal: deals[1], column: [3, 2] },
  });
  await pickUpAndMove("Fleet tablets", "ArrowDown");
  await userEvent.keyboard(" ");
  expect(cardsIn("Proposal")).toEqual(["Cloud backup", "Fleet tablets"]);
  await waitFor(() => expect(calls.some((c) => c.method === "POST")).toBe(true));
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({ stage: "Proposal", index: 1 });
  expect(screen.queryByText(/Fleet tablets moved/)).not.toBeInTheDocument();
});

test("winning a deal on the board updates the totals and says what changed", async () => {
  const { calls } = await renderBoard({
    "POST /api/deals/2/move": { deal: { ...deals[1], stage: "Won" }, column: [2, 4] },
  });
  await pickUpAndMove("Fleet tablets", "ArrowRight");
  expect(await within(column("Negotiation")).findByLabelText("1 deals")).toBeInTheDocument();
  await userEvent.keyboard("{ArrowRight}");
  expect(await within(column("Won")).findByLabelText("2 deals")).toBeInTheDocument();
  await userEvent.keyboard(" ");
  expect(boardTotal("Open value")).toHaveTextContent("€128,000");
  expect(boardTotal("Open deals")).toHaveTextContent("2");
  expect(
    await screen.findByText(
      `Fleet tablets moved from Proposal to Won. Close date set to ${formatDate(todayISO())}. Ada Acme is now a customer.`,
    ),
  ).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ stage: "Won" });
});

test("reopening a won deal clears its close date", async () => {
  const { calls } = await renderBoard({
    "POST /api/deals/4/move": { deal: { ...deals[3], stage: "Negotiation" }, column: [4] },
  });
  await pickUpAndMove("Website relaunch", "ArrowLeft");
  expect(await within(column("Negotiation")).findByLabelText("1 deals")).toBeInTheDocument();
  await userEvent.keyboard(" ");
  expect(
    await screen.findByText("Website relaunch moved from Won to Negotiation. Close date cleared."),
  ).toBeInTheDocument();
  expect(card("Website relaunch")).toHaveTextContent("No close date");
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({ stage: "Negotiation", index: 0 });
});

test("a card dragged with the pointer into another column lands there", async () => {
  const { calls } = await renderBoard({
    "POST /api/deals/1/move": { deal: { ...deals[0], stage: "Proposal" }, column: [2, 3, 1] },
  });
  await drag(card("Bakery ovens"), { x: 100, y: 140 }, { x: 700, y: 400 });
  expect(await screen.findByText("Bakery ovens moved from New to Proposal.")).toBeInTheDocument();
  expect(cardsIn("Proposal")).toEqual(["Fleet tablets", "Cloud backup", "Bakery ovens"]);
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({ stage: "Proposal", index: 2 });
  expect(screen.queryByText("Deal page 1")).not.toBeInTheDocument();
});

test("a card let go off the board goes back where it was", async () => {
  const { calls } = await renderBoard();
  await drag(card("Bakery ovens"), { x: 100, y: 140 }, { x: 100, y: 900 });
  expect(cardsIn("New")).toEqual(["Bakery ovens"]);
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("a failed save puts the card back and says so", async () => {
  await renderBoard({
    "POST /api/deals/1/move": () => ({ status: 500, body: { detail: "Server error." } }),
  });
  await pickUpAndMove("Bakery ovens", "ArrowRight");
  await userEvent.keyboard(" ");
  expect(await screen.findByText("Couldn't move Bakery ovens. It's back where it was.")).toBeInTheDocument();
  expect(cardsIn("New")).toEqual(["Bakery ovens"]);
  expect(cardsIn("Qualified")).toEqual([]);
});

test("Escape cancels a move and saves nothing", async () => {
  const { calls } = await renderBoard();
  await pickUpAndMove("Bakery ovens", "ArrowRight");
  // While in the air, the card shows as a space in the column it would land in, which counts it at once.
  expect(await within(column("Qualified")).findByLabelText("1 deals")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(cardsIn("New")).toEqual(["Bakery ovens"]);
  expect(cardsIn("Qualified")).toEqual([]);
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("dropping a card where it started saves nothing", async () => {
  const { calls } = await renderBoard();
  await pickUpAndMove("Fleet tablets");
  await userEvent.keyboard(" ");
  expect(cardsIn("Proposal")).toEqual(["Fleet tablets", "Cloud backup"]);
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("Add deal in a column opens the form with that stage chosen", async () => {
  await renderBoard({ "GET /api/organizations": [], "GET /api/contacts": [] });
  await userEvent.click(screen.getByRole("button", { name: "Add deal in Negotiation" }));
  const form = screen.getByRole("dialog", { name: "New deal" });
  expect(within(form).getByLabelText("Stage")).toHaveValue("Negotiation");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("New deal opens the form at the first stage", async () => {
  await renderBoard({ "GET /api/organizations": [], "GET /api/contacts": [] });
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  expect(within(screen.getByRole("dialog", { name: "New deal" })).getByLabelText("Stage")).toHaveValue("New");
});

test("says so when the pipeline can't be loaded", async () => {
  setup({ "GET /api/deals": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the pipeline.");
});
