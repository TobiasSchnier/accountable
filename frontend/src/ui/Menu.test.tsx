import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { Menu } from "./Menu";

function setup() {
  const onEdit = vi.fn();
  const onDelete = vi.fn();
  render(
    <>
      <p>Called about the renewal.</p>
      <Menu
        label="Activity actions"
        items={[
          { label: "Edit", onSelect: onEdit },
          { label: "Delete", onSelect: onDelete, danger: true },
        ]}
      />
    </>,
  );
  return { onEdit, onDelete, button: screen.getByRole("button", { name: "Activity actions" }) };
}

test("the button opens a labelled menu and focuses its first item", async () => {
  const { button } = setup();
  expect(button).toHaveAttribute("aria-haspopup", "menu");
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();

  await userEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("menu", { name: "Activity actions" })).toBeInTheDocument();
  expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
});

test("clicking the button again closes it", async () => {
  const { button } = setup();
  await userEvent.click(button);
  await userEvent.click(button);
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("choosing an item runs it and closes the menu", async () => {
  const { button, onEdit, onDelete } = setup();
  await userEvent.click(button);
  await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(onDelete).toHaveBeenCalledOnce();
  expect(onEdit).not.toHaveBeenCalled();
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});

test("the arrow keys move through the items and wrap around", async () => {
  const { button } = setup();
  await userEvent.click(button);
  const edit = screen.getByRole("menuitem", { name: "Edit" });
  const remove = screen.getByRole("menuitem", { name: "Delete" });

  await userEvent.keyboard("{ArrowDown}");
  expect(remove).toHaveFocus();
  await userEvent.keyboard("{ArrowDown}");
  expect(edit).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  expect(remove).toHaveFocus();
  await userEvent.keyboard("{ArrowUp}");
  expect(edit).toHaveFocus();
});

test("from the button, ArrowDown goes to the first item", async () => {
  const { button } = setup();
  await userEvent.click(button);
  button.focus();
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
});

test("the arrow keys do nothing while it is closed", async () => {
  const { button } = setup();
  button.focus();
  await userEvent.keyboard("{ArrowDown}{ArrowUp}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});

test("Esc closes it and puts focus back on the button", async () => {
  const { button } = setup();
  await userEvent.click(button);
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
  expect(button).toHaveFocus();
});

test("a click elsewhere closes it, a click inside doesn't", async () => {
  const { button } = setup();
  await userEvent.click(button);
  await userEvent.click(screen.getByRole("menu"));
  expect(screen.getByRole("menu")).toBeInTheDocument();
  await userEvent.click(screen.getByText("Called about the renewal."));
  expect(screen.queryByRole("menu")).not.toBeInTheDocument();
});
