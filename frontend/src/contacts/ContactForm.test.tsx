import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { ContactForm } from "./ContactForm";
import type { Contact } from "./queries";

const organizations = [
  { id: 2, name: "Northwind", contact_count: 1, open_deal_count: 0, open_value: 0 },
  { id: 1, name: "Acme", contact_count: 2, open_deal_count: 0, open_value: 0 },
];

const contact: Contact = {
  id: 7,
  name: "Ada Lovelace",
  email: "ada@acme.example",
  phone: "+49 30 1234",
  job_title: "CTO",
  organization_id: 1,
  organization_name: "Acme",
  status: "Qualified",
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(props: Partial<Parameters<typeof ContactForm>[0]> = {}, extraRoutes = {}) {
  const calls = mockApi({ "GET /api/organizations": organizations, ...extraRoutes });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithClient(
    <>
      <ContactForm onClose={onClose} onSaved={onSaved} {...props} />
      <Toasts />
    </>,
  );
  return { calls, onClose, onSaved };
}

const organizationOptions = () =>
  within(screen.getByLabelText("Organization", { exact: false }))
    .getAllByRole("option")
    .map((o) => o.textContent);

async function waitForOrganizations() {
  await waitFor(() => expect(organizationOptions()).toContain("Acme"));
}

test("a new contact starts as a Lead, with organizations in name order", async () => {
  setup();
  await waitForOrganizations();
  expect(screen.getByRole("heading", { name: "New contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("Status")).toHaveValue("Lead");
  expect(organizationOptions()).toEqual(["No organization", "Acme", "Northwind"]);
});

test("a missing name and a bad email show errors and nothing is sent", async () => {
  const { calls } = setup();
  await waitForOrganizations();
  await userEvent.type(screen.getByLabelText("Email", { exact: false }), "ada@nowhere");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByLabelText("Name").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("a name over 120 characters is caught", async () => {
  setup();
  await waitForOrganizations();
  await userEvent.click(screen.getByLabelText("Name"));
  await userEvent.paste("x".repeat(121));
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByText("Use 120 characters or fewer.")).toBeInTheDocument();
});

test("fixing a field clears its error", async () => {
  setup();
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByText("Required.")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Name"), "A");
  expect(screen.queryByText("Required.")).not.toBeInTheDocument();
});

test("creating a contact sends every field, then confirms and closes", async () => {
  const { calls, onClose, onSaved } = setup({}, { "POST /api/contacts": () => ({ status: 201, body: contact }) });
  await waitForOrganizations();
  await userEvent.type(screen.getByLabelText("Name"), "Ada Lovelace");
  await userEvent.selectOptions(screen.getByLabelText("Status"), "Qualified");
  await userEvent.selectOptions(screen.getByLabelText("Organization", { exact: false }), "Acme");
  await userEvent.type(screen.getByLabelText("Job title", { exact: false }), "CTO");
  await userEvent.type(screen.getByLabelText("Email", { exact: false }), "ada@acme.example");
  await userEvent.type(screen.getByLabelText("Phone", { exact: false }), "+49 30 1234");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Contact saved.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({
    name: "Ada Lovelace",
    status: "Qualified",
    organization_id: 1,
    job_title: "CTO",
    email: "ada@acme.example",
    phone: "+49 30 1234",
  });
  expect(onSaved).toHaveBeenCalledWith(contact);
  expect(onClose).toHaveBeenCalled();
});

test("editing fills in the contact and can clear the organization", async () => {
  const { calls } = setup({ contact }, { "PUT /api/contacts/7": () => ({ status: 200, body: contact }) });
  await waitForOrganizations();
  expect(screen.getByRole("heading", { name: "Edit contact" })).toBeInTheDocument();
  expect(screen.getByLabelText("Name")).toHaveValue("Ada Lovelace");
  expect(screen.getByLabelText("Status")).toHaveValue("Qualified");
  expect(screen.getByLabelText("Organization", { exact: false })).toHaveValue("1");
  await userEvent.selectOptions(screen.getByLabelText("Organization", { exact: false }), "No organization");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PUT")).toBeDefined());
  expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({ name: "Ada Lovelace", organization_id: null });
});

test("defaults fill in the organization and status for a new contact", async () => {
  setup({ defaults: { organization_id: 2, status: "Customer" } });
  await waitForOrganizations();
  expect(screen.getByLabelText("Organization", { exact: false })).toHaveValue("2");
  expect(screen.getByLabelText("Status")).toHaveValue("Customer");
});

test("field errors from the server show beside their fields", async () => {
  const { onClose } = setup(
    { contact },
    {
      "PUT /api/contacts/7": () => ({
        status: 422,
        body: { detail: "Check the highlighted fields.", errors: { email: "Enter a valid email address." } },
      }),
    },
  );
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
  expect(screen.getByLabelText("Email", { exact: false })).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(onClose).not.toHaveBeenCalled();
});

test("a failed save says so and keeps the form open", async () => {
  const { onClose } = setup(
    { contact },
    { "PUT /api/contacts/7": () => ({ status: 500, body: { detail: "Server error." } }) },
  );
  await waitForOrganizations();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the contact. Try again.");
  expect(onClose).not.toHaveBeenCalled();
});
