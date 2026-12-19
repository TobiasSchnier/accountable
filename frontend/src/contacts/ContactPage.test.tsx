import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { ContactPage } from "./ContactPage";
import type { ContactDetail } from "./queries";

const contact: ContactDetail = {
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
  deals: [
    {
      id: 21,
      name: "Fleet tablets",
      organization_name: "Acme",
      stage: "Proposal",
      value: 50_000,
      probability: 40,
      close_date: "2026-11-01",
      is_late: true,
    },
    {
      id: 22,
      name: "Support plan",
      organization_name: "Acme",
      stage: "New",
      value: 1_200,
      probability: 10,
      close_date: null,
      is_late: false,
    },
  ],
};

const loner: ContactDetail = {
  ...contact,
  id: 8,
  name: "Solo Person",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "Lead",
  deals: [],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(id: number, routes: Record<string, unknown>) {
  const calls = mockApi({
    "GET /api/organizations": [],
    [`GET /api/contacts/${id}/timeline`]: [],
    ...routes,
  });
  const router = createMemoryRouter(
    [
      { path: "/contacts/:id", element: <ContactPage /> },
      { path: "/contacts", element: <p>All contacts</p> },
    ],
    { initialEntries: [`/contacts/${id}`] },
  );
  renderWithClient(<RouterProvider router={router} />);
  return { calls, router };
}

const details = () => screen.getByRole("heading", { name: "Details" }).closest("section")!;
const detail = (label: string) => within(details()).getByText(label).nextElementSibling!;

test("shows the contact's details, with links to write to them and to their organization", async () => {
  setup(7, { "GET /api/contacts/7": contact });
  expect(await screen.findByRole("heading", { name: /Ada Lovelace/ })).toHaveTextContent("Ada Lovelace Qualified");
  expect(screen.getByText("CTO at Acme")).toBeInTheDocument();
  expect(within(details()).getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
  expect(within(details()).getByRole("link", { name: "ada@acme.example" })).toHaveAttribute(
    "href",
    "mailto:ada@acme.example",
  );
  expect(detail("Phone")).toHaveTextContent("+49 30 1234");
  expect(detail("Job title")).toHaveTextContent("CTO");
});

test("lists the deals they lead, each linking to the deal", async () => {
  setup(7, { "GET /api/contacts/7": contact });
  const fleet = await screen.findByRole("link", { name: /Fleet tablets/ });
  expect(fleet).toHaveAttribute("href", "/deals/21");
  expect(fleet).toHaveTextContent("€50,000");
  expect(fleet).toHaveTextContent("01.11.2026");
  expect(fleet).toHaveTextContent("Late");
  expect(fleet).toHaveTextContent("Proposal");
  expect(screen.getByRole("link", { name: /Support plan/ })).toHaveTextContent("No close date");
  expect(screen.getByRole("heading", { name: "Deals they lead" }).parentElement).toHaveTextContent(
    /^Deals they lead2$/,
  );
});

test("shows the timeline for the contact", async () => {
  setup(7, { "GET /api/contacts/7": contact });
  expect(await screen.findByText("Nothing logged yet.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Log note" })).toBeInTheDocument();
});

test("a contact with little on file says what's missing", async () => {
  setup(8, { "GET /api/contacts/8": loner });
  await screen.findByRole("heading", { name: /Solo Person/ });
  expect(screen.getByRole("link", { name: "Contacts" })).toHaveAttribute("href", "/contacts");
  expect(detail("Organization")).toHaveTextContent("No organization");
  expect(detail("Email")).toHaveTextContent("Not set");
  expect(detail("Phone")).toHaveTextContent("Not set");
  expect(screen.getByText("Not the main contact on any deal.")).toBeInTheDocument();
});

test("says so when the contact doesn't exist", async () => {
  setup(99, { "GET /api/contacts/99": () => ({ status: 404, body: { detail: "Not found." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("This contact doesn't exist.");
  expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
});

test("says so when the contact can't be loaded", async () => {
  setup(7, { "GET /api/contacts/7": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the contact.");
});

test("edit opens the form with the contact filled in", async () => {
  setup(7, { "GET /api/contacts/7": contact });
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const form = screen.getByRole("dialog", { name: "Edit contact" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Ada Lovelace");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("deleting the contact goes back to the contacts list", async () => {
  const { router } = setup(7, {
    "GET /api/contacts/7": contact,
    "GET /api/contacts/7/delete-preview": { activities: 2, deals: 2 },
    "DELETE /api/contacts/7": () => ({ status: 204 }),
  });
  await userEvent.click(await screen.findByRole("button", { name: "Delete contact" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Ada Lovelace?" });
  await within(dialog).findByText("Their 2 activities and follow-ups will be deleted.");
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete contact" }));
  expect(await screen.findByText("All contacts")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/contacts");
});

test("cancelling the delete stays on the contact", async () => {
  setup(7, { "GET /api/contacts/7": contact, "GET /api/contacts/7/delete-preview": { activities: 0, deals: 0 } });
  await userEvent.click(await screen.findByRole("button", { name: "Delete contact" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(screen.getByRole("heading", { name: /Ada Lovelace/ })).toBeInTheDocument();
});

test("shows who added the contact and who last changed it", async () => {
  const dana = { id: "dana", name: "Dana Ortiz", initials: "DO" };
  const sam = { id: "sam", name: "Sam Lee", initials: "SL" };
  setup(7, {
    "GET /api/contacts/7": { ...contact, created_by: dana, updated_by: sam, updated_at: "2026-12-15T09:00:00" },
  });
  await screen.findByRole("heading", { name: /Ada Lovelace/ });
  expect(detail("Added")).toHaveTextContent("Dana Ortiz · ");
  expect(detail("Last changed")).toHaveTextContent("Sam Lee · 15.12.2026");
});
