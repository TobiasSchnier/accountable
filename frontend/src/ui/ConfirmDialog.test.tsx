import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { ConfirmDialog } from "./ConfirmDialog";

// jsdom does no layout, so every element looks hidden to the focus trap. Give each one a parent box.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
    return this.parentElement;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A delete button that opens the dialog, as the record pages have. */
function DeleteButton({ onConfirm, busy }: { onConfirm: () => void; busy?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Delete deal</button>
      {open ? (
        <ConfirmDialog
          title="Delete Fleet tablets?"
          confirmLabel="Delete deal"
          onConfirm={onConfirm}
          onCancel={() => setOpen(false)}
          busy={busy}
        >
          Its 3 activities will be deleted.
        </ConfirmDialog>
      ) : null}
    </>
  );
}

async function setup(busy = false) {
  const onConfirm = vi.fn();
  render(<DeleteButton onConfirm={onConfirm} busy={busy} />);
  await userEvent.click(screen.getByRole("button", { name: "Delete deal" }));
  return { onConfirm, dialog: screen.getByRole("alertdialog") };
}

test("it is named by its title and described by what will happen", async () => {
  const { dialog } = await setup();
  expect(dialog).toHaveAccessibleName("Delete Fleet tablets?");
  expect(dialog).toHaveAccessibleDescription("Its 3 activities will be deleted.");
  expect(dialog).toHaveAttribute("aria-modal", "true");
});

test("Cancel has focus when it opens, so Enter cancels rather than deletes", async () => {
  const { onConfirm } = await setup();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(onConfirm).not.toHaveBeenCalled();
});

test("confirming calls onConfirm", async () => {
  const { dialog, onConfirm } = await setup();
  await userEvent.click(screen.getAllByRole("button", { name: "Delete deal" }).find((b) => dialog.contains(b))!);
  expect(onConfirm).toHaveBeenCalledOnce();
});

test("while busy the confirm button is disabled", async () => {
  const { dialog } = await setup(true);
  const confirm = screen.getAllByRole("button", { name: "Delete deal" }).find((b) => dialog.contains(b));
  expect(confirm).toBeDisabled();
});

test("Esc cancels and focus goes back to the button that opened it", async () => {
  await setup();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Delete deal" })).toHaveFocus();
});

test("Cancel closes it", async () => {
  await setup();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("a click beside the dialog cancels, a click inside it doesn't", async () => {
  const { dialog } = await setup();
  await userEvent.click(screen.getByRole("heading", { name: "Delete Fleet tablets?" }));
  expect(dialog).toBeInTheDocument();
  await userEvent.click(dialog.parentElement!);
  expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
});

test("Tab and Shift+Tab stay inside the dialog", async () => {
  const { dialog } = await setup();
  const cancel = screen.getByRole("button", { name: "Cancel" });
  const confirm = screen.getAllByRole("button", { name: "Delete deal" }).find((b) => dialog.contains(b));
  await userEvent.tab();
  expect(confirm).toHaveFocus();
  await userEvent.tab();
  expect(cancel).toHaveFocus();
  await userEvent.tab({ shift: true });
  expect(confirm).toHaveFocus();
});

test("with the confirm button disabled, Tab keeps focus on Cancel", async () => {
  await setup(true);
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Cancel" })).toHaveFocus();
});
