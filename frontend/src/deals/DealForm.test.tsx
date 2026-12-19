import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { DealForm } from "./DealForm";
import type { Deal } from "./queries";

const organizations = [
  { id: 1, name: "Acme", contact_count: 2, open_deal_count: 0, open_value: 0 },
  { id: 2, name: "Northwind", contact_count: 1, open_deal_count: 0, open_value: 0 },
];
const contacts = [
  { id: 10, name: "Ada Acme", organization_id: 1, organization_name: "Acme", status: "Lead" },
  { id: 11, name: "Bob Acme", organization_id: 1, organization_name: "Acme", status: "Lead" },
  { id: 20, name: "Nina North", organization_id: 2, organization_name: "Northwind", status: "Lead" },
  { id: 30, name: "Solo Person", organization_id: null, organization_name: null, status: "Lead" },
];

const deal: Deal = {
  id: 5,
  name: "Fleet tablets",
  organization_id: 1,
  organization_name: "Acme",
  contact_id: 10,
  contact_name: "Ada Acme",
  stage: "Proposal",
  value: 50_000,
  probability: 40,
  close_date: "2027-02-01",
  position: 0,
  is_late: false,
  expected_revenue: 20_000,
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(props: Partial<Parameters<typeof DealForm>[0]> = {}, extraRoutes = {}) {
  const calls = mockApi({ "GET /api/organizations": organizations, "GET /api/contacts": contacts, ...extraRoutes });
  const onClose = vi.fn();
  renderWithClient(<DealForm onClose={onClose} {...props} />);
  return { calls, onClose };
}

const options = (label: string) =>
  within(screen.getByLabelText(label, { exact: false }))
    .getAllByRole("option")
    .map((o) => o.textContent);

async function waitForOrganizations() {
  await waitFor(() => expect(options("Organization")).toContain("Acme"));
}

test("required fields show errors and nothing is sent", async () => {
  const { calls } = setup();
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByLabelText("Name").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByText("Choose an organization.")).toBeInTheDocument();
  expect(screen.getByLabelText("Value (€)").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("a negative value and a probability over 100 are caught", async () => {
  setup();
  await waitForOrganizations();
  await userEvent.type(screen.getByLabelText("Value (€)"), "-5");
  const probability = screen.getByLabelText("Probability (%)");
  await userEvent.clear(probability);
  await userEvent.type(probability, "120");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByText("Must be 0 or more.")).toBeInTheDocument();
  expect(screen.getByText("Must be 100 or less.")).toBeInTheDocument();
});

test("field errors from the server show under their fields", async () => {
  const { calls, onClose } = setup(
    { deal },
    {
      "PUT /api/deals/5": () => ({
        status: 422,
        body: {
          detail: "Check the highlighted fields.",
          errors: { name: "Use 120 characters or fewer.", contact_id: "Choose a contact at this deal's organization." },
        },
      }),
    },
  );
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Use 120 characters or fewer.")).toBeInTheDocument();
  expect(screen.getByText("Choose a contact at this deal's organization.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({
    name: "Fleet tablets",
    stage: "Proposal",
    value: 50_000,
  });
  expect(onClose).not.toHaveBeenCalled();
});

test("contacts are limited to the organization", async () => {
  setup();
  await waitForOrganizations();
  expect(screen.getByLabelText("Main contact", { exact: false })).toBeDisabled();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(options("Main contact")).toEqual(["No main contact", "Ada Acme", "Bob Acme"]);
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  expect(options("Main contact")).toEqual(["No main contact", "Nina North"]);
});

test("a warning before a main contact is cleared", async () => {
  setup({ deal });
  await waitFor(() => expect(options("Main contact")).toContain("Ada Acme"));
  expect(screen.queryByText(/saving will clear the main contact/)).not.toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  expect(screen.getByText("Ada Acme isn't at Northwind, so saving will clear the main contact.")).toBeInTheDocument();
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.queryByText(/saving will clear the main contact/)).not.toBeInTheDocument();
});

test("a warning when a contact picked in the form is cleared by a change of organization", async () => {
  setup();
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  await userEvent.selectOptions(screen.getByLabelText("Main contact", { exact: false }), "Bob Acme");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  expect(screen.getByText("Bob Acme isn't at Northwind, so saving will clear the main contact.")).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.queryByText(/saving will clear the main contact/)).not.toBeInTheDocument();
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("11");
});

test("choosing an organization clears only its own error", async () => {
  setup();
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByText("Choose an organization.")).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.queryByText("Choose an organization.")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Name").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByLabelText("Value (€)").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
});

test("the stage is preset from the board, with its probability", async () => {
  const { calls } = setup(
    { defaults: { stage: "Negotiation" } },
    { "POST /api/deals": () => ({ status: 201, body: deal }) },
  );
  await waitForOrganizations();
  expect(screen.getByLabelText("Stage")).toHaveValue("Negotiation");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(60);
  await userEvent.type(screen.getByLabelText("Name"), "Board deal");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  await userEvent.type(screen.getByLabelText("Value (€)"), "1200");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.method === "POST")).toBeDefined());
  expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
    name: "Board deal",
    organization_id: 1,
    stage: "Negotiation",
    probability: 60,
    value: 1200,
  });
});

test("changing the stage brings its probability unless one was typed", async () => {
  setup({ deal });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(60);
  const probability = screen.getByLabelText("Probability (%)");
  await userEvent.clear(probability);
  await userEvent.type(probability, "75");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Proposal");
  expect(probability).toHaveValue(75);
});

test("moving between open stages keeps a missing close date missing", async () => {
  setup({ deal: { ...deal, close_date: null } });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
  expect(screen.getByLabelText("Expected close date", { exact: false })).toHaveValue("");
});

test("moving between open stages keeps the stored close date", async () => {
  setup({ deal });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
  expect(screen.getByLabelText("Expected close date", { exact: false })).toHaveValue("01.02.2027");
});

test("switching the organization away and back keeps the main contact", async () => {
  const { calls } = setup({ deal }, { "PUT /api/deals/5": () => ({ status: 200, body: deal }) });
  await waitFor(() => expect(options("Main contact")).toContain("Ada Acme"));
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("10");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PUT")).toBeDefined());
  expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({ organization_id: 1, contact_id: 10 });
});

test("a main contact who moved organization comes back with the deal's own organization", async () => {
  // Solo Person is the deal's main contact but has since left Acme; the deal keeps them while it stays with Acme.
  setup({ deal: { ...deal, contact_id: 30, contact_name: "Solo Person" } });
  await waitFor(() => expect(options("Main contact")).toContain("Solo Person"));
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("30");
});

test("a main contact chosen as none stays none after switching the organization", async () => {
  setup({ deal });
  await waitFor(() => expect(options("Main contact")).toContain("Ada Acme"));
  await userEvent.selectOptions(screen.getByLabelText("Main contact", { exact: false }), "No main contact");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Northwind");
  await userEvent.selectOptions(screen.getByLabelText("Organization"), "Acme");
  expect(screen.getByLabelText("Main contact", { exact: false })).toHaveValue("");
});

test("switching the stage away and back keeps a hand-set probability", async () => {
  setup({ deal: { ...deal, probability: 35 } });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Negotiation");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(60);
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Proposal");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(35);
});

test("switching a won deal's stage away and back keeps its close date", async () => {
  setup({ deal: { ...deal, stage: "Won", probability: 100, close_date: "2026-11-03" } });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Lost");
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Won");
  expect(screen.getByLabelText("Close date", { exact: false })).toHaveValue("03.11.2026");
});

test("a won deal can't be saved without a close date", async () => {
  const { calls } = setup({ deal: { ...deal, stage: "Won", probability: 100, close_date: "2026-11-03" } });
  await waitForOrganizations();
  await userEvent.clear(screen.getByLabelText("Close date", { exact: false }));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter the date the deal was won or lost.")).toBeInTheDocument();
  expect(calls.filter((c) => c.method === "PUT")).toEqual([]);
});

test("winning in the form sets today as the close date", async () => {
  setup({ deal });
  await waitForOrganizations();
  await userEvent.selectOptions(screen.getByLabelText("Stage"), "Won");
  const today = new Date();
  const expected =
    [today.getDate(), today.getMonth() + 1].map((n) => String(n).padStart(2, "0")).join(".") +
    `.${today.getFullYear()}`;
  expect(screen.getByLabelText("Close date", { exact: false })).toHaveValue(expected);
  expect(screen.getByLabelText("Probability (%)")).toHaveValue(100);
});
