import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { mockApi, renderWithClient } from "../test-utils";
import { Toasts } from "../ui/Toasts";
import { OrganizationForm } from "./OrganizationForm";
import type { Organization } from "./queries";

const organization: Organization = {
  id: 3,
  name: "Northwind Traders",
  website: "https://northwind.example",
  industry: "Retail",
  notes: "Met at the trade fair.",
  created_at: "2026-12-01T10:00:00",
  created_by: null,
  updated_at: "2026-12-01T10:00:00",
  updated_by: null,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(props: Partial<Parameters<typeof OrganizationForm>[0]> = {}, extraRoutes = {}) {
  const calls = mockApi({ "GET /api/industries": ["Retail", "Software"], ...extraRoutes });
  const onClose = vi.fn();
  const onSaved = vi.fn();
  renderWithClient(
    <>
      <OrganizationForm onClose={onClose} onSaved={onSaved} {...props} />
      <Toasts />
    </>,
  );
  return { calls, onClose, onSaved };
}

const industryInput = () => screen.getByLabelText("Industry", { exact: false }) as HTMLInputElement;

test("a missing name shows an error and nothing is sent", async () => {
  const { calls } = setup();
  expect(screen.getByRole("heading", { name: "New organization" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(screen.getByLabelText("Name").closest("div")).toHaveTextContent("Required.");
  expect(screen.getByRole("alert")).toHaveTextContent("Check the highlighted fields.");
  expect(calls.filter((c) => c.method === "POST")).toEqual([]);
});

test("the website field says https:// is added", () => {
  setup();
  expect(screen.getByLabelText("Website", { exact: false })).toHaveAccessibleDescription(
    "https:// is added if you leave it out.",
  );
});

test("industry suggests the industries already in use", async () => {
  setup();
  await waitFor(() =>
    expect([...industryInput().list!.querySelectorAll("option")].map((o) => o.value)).toEqual(["Retail", "Software"]),
  );
});

test("creating an organization sends every field, then confirms and closes", async () => {
  const { calls, onClose, onSaved } = setup(
    {},
    { "POST /api/organizations": () => ({ status: 201, body: organization }) },
  );
  await userEvent.type(screen.getByLabelText("Name"), "Northwind Traders");
  await userEvent.type(screen.getByLabelText("Website", { exact: false }), "northwind.example");
  await userEvent.type(industryInput(), "Retail");
  await userEvent.type(screen.getByLabelText("Notes", { exact: false }), "Met at the trade fair.");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Organization saved.")).toBeInTheDocument();
  expect(calls.find((c) => c.method === "POST")?.body).toEqual({
    name: "Northwind Traders",
    website: "northwind.example",
    industry: "Retail",
    notes: "Met at the trade fair.",
  });
  expect(onSaved).toHaveBeenCalledWith(organization);
  expect(onClose).toHaveBeenCalled();
});

test("editing fills in the organization and saves changes", async () => {
  const { calls } = setup(
    { organization },
    { "PUT /api/organizations/3": () => ({ status: 200, body: organization }) },
  );
  expect(screen.getByRole("heading", { name: "Edit organization" })).toBeInTheDocument();
  expect(screen.getByLabelText("Website", { exact: false })).toHaveValue("https://northwind.example");
  expect(industryInput()).toHaveValue("Retail");
  expect(screen.getByLabelText("Notes", { exact: false })).toHaveValue("Met at the trade fair.");
  await userEvent.clear(screen.getByLabelText("Name"));
  await userEvent.type(screen.getByLabelText("Name"), "Northwind");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PUT")).toBeDefined());
  expect(calls.find((c) => c.method === "PUT")?.body).toMatchObject({ name: "Northwind", industry: "Retail" });
});

test("a website the server rejects shows its error in place of the hint", async () => {
  const { onClose } = setup(
    {},
    {
      "POST /api/organizations": () => ({
        status: 422,
        body: {
          detail: "Check the highlighted fields.",
          errors: { website: "Enter a web address starting with http:// or https://." },
        },
      }),
    },
  );
  await userEvent.type(screen.getByLabelText("Name"), "Northwind");
  await userEvent.type(screen.getByLabelText("Website", { exact: false }), "ftp://northwind.example");
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  const website = screen.getByLabelText("Website", { exact: false });
  await waitFor(() =>
    expect(website).toHaveAccessibleDescription("Enter a web address starting with http:// or https://."),
  );
  expect(website).toHaveAttribute("aria-invalid", "true");
  expect(screen.queryByText("https:// is added if you leave it out.")).not.toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("a failed save says so and keeps the form open", async () => {
  const { onClose } = setup(
    { organization },
    { "PUT /api/organizations/3": () => ({ status: 500, body: { detail: "Server error." } }) },
  );
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't save the organization. Try again.");
  expect(onClose).not.toHaveBeenCalled();
});
