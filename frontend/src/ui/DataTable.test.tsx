import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DataTable, type ColumnSpec } from "./DataTable";

type Org = { id: number; name: string; industry: string | null; notes: string; value: number };

const rows: Org[] = [
  { id: 1, name: "Northwind Traders", industry: "Retail", notes: "secret word", value: 300 },
  { id: 2, name: "acme corp", industry: null, notes: "", value: 1000 },
  { id: 3, name: "Brightwater Health", industry: "Healthcare", notes: "", value: 20 },
];

const columns: ColumnSpec<Org>[] = [
  { id: "name", header: "Name", value: (r) => r.name, searchable: true },
  { id: "industry", header: "Industry", value: (r) => r.industry, searchable: true },
  { id: "notes", header: "Notes", value: (r) => r.notes },
  { id: "value", header: "Value", value: (r) => r.value, align: "right" },
];

function setup(data = rows) {
  render(
    <DataTable
      rows={data}
      columns={columns}
      noun={{ one: "organization", many: "organizations" }}
      rowLabel={(r) => r.name}
      onEdit={() => {}}
      onDelete={() => {}}
      emptyAction={<button>New organization</button>}
    />,
  );
}

const names = () => screen.getAllByRole("row").slice(1).map((row) => within(row).getAllByRole("cell")[0].textContent);

test("search ignores case", async () => {
  setup();
  await userEvent.type(screen.getByRole("searchbox", { name: "Search organizations" }), "NORTH");
  expect(names()).toEqual(["Northwind Traders"]);
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "healthcare");
  expect(names()).toEqual(["Brightwater Health"]);
});

test("search covers only the named columns", async () => {
  setup();
  await userEvent.type(screen.getByRole("searchbox"), "secret");
  expect(names()).toEqual([]);
  expect(screen.getByText('No organizations match "secret".')).toBeInTheDocument();
});

test("clicking a heading sorts and clicking again reverses it", async () => {
  setup();
  const nameHeading = screen.getByRole("button", { name: "Name" });
  await userEvent.click(nameHeading);
  expect(names()).toEqual(["acme corp", "Brightwater Health", "Northwind Traders"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "ascending");
  await userEvent.click(nameHeading);
  expect(names()).toEqual(["Northwind Traders", "Brightwater Health", "acme corp"]);
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");

  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(names()).toEqual(["Brightwater Health", "Northwind Traders", "acme corp"]);
});

test("empty values sort last", async () => {
  setup();
  await userEvent.click(screen.getByRole("button", { name: "Industry" }));
  expect(names()).toEqual(["Brightwater Health", "Northwind Traders", "acme corp"]);
});

test("with no records it says so and shows the add button", () => {
  setup([]);
  expect(screen.getByText("There are no organizations yet.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New organization" })).toBeInTheDocument();
});

test("each row has labelled edit and delete buttons", () => {
  setup();
  expect(screen.getByRole("button", { name: "Edit Northwind Traders" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete acme corp" })).toBeInTheDocument();
});
