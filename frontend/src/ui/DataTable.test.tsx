import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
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

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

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

describe("opening and row actions", () => {
  function setupWithActions(onOpen?: (row: Org) => void) {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <DataTable
        rows={rows}
        columns={[
          ...columns,
          { id: "site", header: "Site", value: (r) => r.name, cell: (r) => <a href={`#${r.id}`}>Visit {r.name}</a> },
        ]}
        noun={{ one: "organization", many: "organizations" }}
        rowLabel={(r) => r.name}
        onOpen={onOpen}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );
    return { onEdit, onDelete };
  }

  test("clicking a row opens its record", async () => {
    const onOpen = vi.fn();
    setupWithActions(onOpen);
    await userEvent.click(screen.getByRole("cell", { name: "Northwind Traders" }));
    expect(onOpen).toHaveBeenCalledWith(rows[0]);
  });

  test("edit and delete act on their own row without opening it", async () => {
    const onOpen = vi.fn();
    const { onEdit, onDelete } = setupWithActions(onOpen);
    await userEvent.click(screen.getByRole("button", { name: "Edit acme corp" }));
    expect(onEdit).toHaveBeenCalledWith(rows[1]);
    await userEvent.click(screen.getByRole("button", { name: "Delete Brightwater Health" }));
    expect(onDelete).toHaveBeenCalledWith(rows[2]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  test("a link inside a row follows the link rather than opening the row", async () => {
    const onOpen = vi.fn();
    setupWithActions(onOpen);
    await userEvent.click(screen.getByRole("link", { name: "Visit acme corp" }));
    expect(onOpen).not.toHaveBeenCalled();
  });
});

test("a table without edit or delete has no actions column", () => {
  render(<DataTable rows={rows} columns={columns} noun={{ one: "deal", many: "deals" }} rowLabel={(r) => r.name} />);
  expect(screen.getAllByRole("columnheader")).toHaveLength(columns.length);
  expect(screen.queryByRole("button", { name: /Edit|Delete/ })).not.toBeInTheDocument();
});

test("it counts the records, and how many of them the search shows", async () => {
  setup();
  expect(screen.getByText("3 organizations")).toBeInTheDocument();
  await userEvent.type(screen.getByRole("searchbox"), "acme");
  expect(screen.getByText("1 of 3 organizations")).toBeInTheDocument();
});

test("a single record is counted in the singular", () => {
  setup(rows.slice(0, 1));
  expect(screen.getByText("1 organization")).toBeInTheDocument();
});

test("when another filter empties the table it says so and offers no add button", () => {
  render(
    <DataTable
      rows={[]}
      columns={columns}
      noun={{ one: "contact", many: "contacts" }}
      rowLabel={(r) => r.name}
      emptyAction={<button>New contact</button>}
      emptyText="No contacts with this status."
    />,
  );
  expect(screen.getByText("No contacts with this status.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "New contact" })).not.toBeInTheDocument();
});

test("a starting sort orders the rows before any click", () => {
  render(
    <DataTable
      rows={rows}
      columns={columns}
      noun={{ one: "organization", many: "organizations" }}
      rowLabel={(r) => r.name}
      initialSort={[{ id: "value", desc: true }]}
    />,
  );
  expect(names()).toEqual(["acme corp", "Northwind Traders", "Brightwater Health"]);
  expect(screen.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
  expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "none");
});

test("extra toolbar controls show beside the search", () => {
  render(
    <DataTable
      rows={rows}
      columns={columns}
      noun={{ one: "organization", many: "organizations" }}
      rowLabel={(r) => r.name}
      toolbar={<button>New organization</button>}
    />,
  );
  expect(screen.getByRole("button", { name: "New organization" })).toBeInTheDocument();
});
