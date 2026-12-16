import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { DetailsPanel, LinkedList, RecordLayout, Stack } from "./Details";

function setup(title?: string) {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <DetailsPanel
      title={title}
      rows={[
        ["Industry", "Retail"],
        ["Website", null],
        ["Notes", ""],
        ["Value", 0],
      ]}
      onEdit={onEdit}
      onDelete={onDelete}
      editLabel="Edit organization"
      deleteLabel="Delete organization"
    >
      <p>Northwind Traders</p>
    </DetailsPanel>,
  );
  return { onEdit, onDelete };
}

const valueOf = (label: string) => screen.getByText(label, { selector: "dt" }).nextElementSibling;

test("it lists every field under a Details heading", () => {
  setup();
  expect(screen.getByRole("heading", { name: "Details" })).toBeInTheDocument();
  expect(screen.getByText("Northwind Traders")).toBeInTheDocument();
  expect(valueOf("Industry")).toHaveTextContent("Retail");
});

test("empty fields say Not set, but zero is a value", () => {
  setup();
  expect(valueOf("Website")).toHaveTextContent("Not set");
  expect(valueOf("Notes")).toHaveTextContent("Not set");
  expect(valueOf("Value")).toHaveTextContent("0");
});

test("the heading can be renamed", () => {
  setup("Contact");
  expect(screen.getByRole("heading", { name: "Contact" })).toBeInTheDocument();
});

test("Edit and Delete run their actions", async () => {
  const { onEdit, onDelete } = setup();
  await userEvent.click(screen.getByRole("button", { name: "Edit organization" }));
  expect(onEdit).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "Delete organization" }));
  expect(onDelete).toHaveBeenCalledOnce();
});

test("a linked list shows its records", () => {
  render(
    <LinkedList empty="No deals with this organization yet.">
      {[<li key={1}>Fleet tablets</li>, <li key={2}>Store refit</li>]}
    </LinkedList>,
  );
  expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(2);
  expect(screen.queryByText("No deals with this organization yet.")).not.toBeInTheDocument();
});

test("an empty linked list says so", () => {
  render(<LinkedList empty="No contacts at this organization yet.">{[]}</LinkedList>);
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
  expect(screen.getByText("No contacts at this organization yet.")).toBeInTheDocument();
});

test("the record layout and stack show their content", () => {
  render(
    <RecordLayout>
      <p>Details</p>
      <Stack>
        <p>Timeline</p>
      </Stack>
    </RecordLayout>,
  );
  expect(screen.getByText("Details")).toBeInTheDocument();
  expect(screen.getByText("Timeline")).toBeInTheDocument();
});
