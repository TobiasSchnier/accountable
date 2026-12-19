import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { ContactsPage } from "./ContactsPage";
import type { Contact } from "./queries";

function makeContact(id: number, name: string, status: Contact["status"], organization?: [number, string]): Contact {
  return {
    id,
    name,
    email: `${name.split(" ")[0].toLowerCase()}@mail.example`,
    phone: null,
    job_title: id === 3 ? "Buyer" : null,
    organization_id: organization?.[0] ?? null,
    organization_name: organization?.[1] ?? null,
    status,
    created_at: "2026-12-01T10:00:00",
    created_by: null,
    updated_at: "2026-12-01T10:00:00",
    updated_by: null,
  };
}

const contacts = [
  makeContact(1, "Ada Lovelace", "Lead", [1, "Acme"]),
  makeContact(2, "Bob Brown", "Qualified"),
  makeContact(3, "Cleo Customer", "Customer", [2, "Northwind"]),
  makeContact(4, "Dan North", "Lead", [2, "Northwind"]),
];

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(start = "/contacts", routes: Record<string, unknown> = { "GET /api/contacts": contacts }) {
  const calls = mockApi({ "GET /api/organizations": [], ...routes });
  const router = createMemoryRouter(
    [
      { path: "/contacts", element: <ContactsPage /> },
      { path: "/contacts/:id", element: <p>Contact record</p> },
    ],
    { initialEntries: [start] },
  );
  renderWithClient(<RouterProvider router={router} />);
  return { calls, router };
}

const shownNames = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

const filterButton = (status: string) =>
  within(screen.getByRole("group", { name: "Filter by status" })).getByRole("button", {
    name: new RegExp(`^${status}`),
  });

test("lists contacts by name with each status count", async () => {
  setup();
  await screen.findByText("Ada Lovelace");
  expect(shownNames()).toEqual(["Ada Lovelace", "Bob Brown", "Cleo Customer", "Dan North"]);
  expect(filterButton("All")).toHaveTextContent("All4");
  expect(filterButton("Lead")).toHaveTextContent("Lead2");
  expect(filterButton("Qualified")).toHaveTextContent("Qualified1");
  expect(filterButton("Customer")).toHaveTextContent("Customer1");
  expect(filterButton("All")).toHaveAttribute("aria-pressed", "true");
});

test("shows the organization as a link, or says there is none", async () => {
  setup();
  await screen.findByText("Ada Lovelace");
  expect(screen.getByRole("link", { name: "Acme" })).toHaveAttribute("href", "/organizations/1");
  const bobRow = screen.getByText("Bob Brown").closest("tr")!;
  expect(within(bobRow).getByText("No organization")).toBeInTheDocument();
});

test("the status filter narrows the list and is kept in the address", async () => {
  const { router } = setup();
  await screen.findByText("Ada Lovelace");
  await userEvent.click(filterButton("Lead"));
  expect(shownNames()).toEqual(["Ada Lovelace", "Dan North"]);
  expect(filterButton("Lead")).toHaveAttribute("aria-pressed", "true");
  expect(router.state.location.search).toBe("?status=Lead");
  await userEvent.click(filterButton("All"));
  expect(shownNames()).toHaveLength(4);
  expect(router.state.location.search).toBe("");
});

test("opening the page with a status in the address applies it", async () => {
  setup("/contacts?status=Customer");
  await screen.findByText("Cleo Customer");
  expect(shownNames()).toEqual(["Cleo Customer"]);
  expect(filterButton("Customer")).toHaveAttribute("aria-pressed", "true");
});

test("an unknown status in the address shows everyone", async () => {
  setup("/contacts?status=Nobody");
  await screen.findByText("Ada Lovelace");
  expect(shownNames()).toHaveLength(4);
  expect(filterButton("All")).toHaveAttribute("aria-pressed", "true");
});

test("search and the status filter work together", async () => {
  setup("/contacts?status=Lead");
  await screen.findByText("Ada Lovelace");
  await userEvent.type(screen.getByRole("searchbox", { name: "Search contacts" }), "northwind");
  expect(shownNames()).toEqual(["Dan North"]);
});

test("a status with no contacts says so", async () => {
  setup("/contacts?status=Qualified", { "GET /api/contacts": contacts.filter((c) => c.status !== "Qualified") });
  expect(await screen.findByText("There are no contacts with the Qualified status.")).toBeInTheDocument();
  expect(filterButton("Qualified")).toHaveTextContent("Qualified0");
});

test("with no contacts at all it offers to add one", async () => {
  setup("/contacts", { "GET /api/contacts": [] });
  expect(await screen.findByText("There are no contacts yet.")).toBeInTheDocument();
  expect(screen.getAllByRole("button", { name: "New contact" })).toHaveLength(2);
});

test("says so when the contacts can't be loaded", async () => {
  setup("/contacts", { "GET /api/contacts": () => ({ status: 500, body: { detail: "Server error." } }) });
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load the contacts.");
});

test("sorting by status goes from lead to customer", async () => {
  setup();
  await screen.findByText("Ada Lovelace");
  await userEvent.click(screen.getByRole("button", { name: "Status" }));
  const statuses = screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[5].textContent);
  expect(statuses).toEqual(["Lead", "Lead", "Qualified", "Customer"]);
});

test("clicking a row opens the contact", async () => {
  const { router } = setup();
  await userEvent.click(await screen.findByText("Buyer"));
  expect(await screen.findByText("Contact record")).toBeInTheDocument();
  expect(router.state.location.pathname).toBe("/contacts/3");
});

test("a new contact made under a status filter starts with that status", async () => {
  setup("/contacts?status=Qualified");
  await screen.findByText("Bob Brown");
  await userEvent.click(screen.getByRole("button", { name: "New contact" }));
  const form = screen.getByRole("dialog", { name: "New contact" });
  expect(within(form).getByLabelText("Status")).toHaveValue("Qualified");
  await userEvent.click(within(form).getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("the edit button opens the contact in the form", async () => {
  setup();
  await screen.findByText("Ada Lovelace");
  await userEvent.click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));
  const form = screen.getByRole("dialog", { name: "Edit contact" });
  expect(within(form).getByLabelText("Name")).toHaveValue("Ada Lovelace");
});

test("the delete button asks first, and closes once deleted", async () => {
  const { calls } = setup("/contacts", {
    "GET /api/contacts": contacts,
    "GET /api/contacts/2/delete-preview": { activities: 0, deals: 0 },
    "DELETE /api/contacts/2": () => ({ status: 204 }),
  });
  await screen.findByText("Bob Brown");
  await userEvent.click(screen.getByRole("button", { name: "Delete Bob Brown" }));
  const dialog = screen.getByRole("alertdialog", { name: "Delete Bob Brown?" });
  await within(dialog).findByText("This can't be undone.");
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete contact" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
  expect(calls.some((c) => c.method === "DELETE" && c.path === "/api/contacts/2")).toBe(true);
});

test("cancelling the delete keeps the contact", async () => {
  setup("/contacts", {
    "GET /api/contacts": contacts,
    "GET /api/contacts/2/delete-preview": { activities: 0, deals: 0 },
  });
  await screen.findByText("Bob Brown");
  await userEvent.click(screen.getByRole("button", { name: "Delete Bob Brown" }));
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByText("Bob Brown")).toBeInTheDocument();
});
