import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { DateField } from "./DateField";
import { SlideOver } from "./SlideOver";

// jsdom does no layout, so every element looks hidden to the focus trap. Give each one a parent box.
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockImplementation(function (this: HTMLElement) {
    return this.parentElement;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

type Props = Partial<Parameters<typeof SlideOver>[0]>;

/** A "New deal" button that opens a form, as the list pages have. */
function NewDeal({ onClose, onSubmit = () => {}, children, ...props }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>New deal</button>
      {open ? (
        <SlideOver
          title="New deal"
          onClose={() => {
            setOpen(false);
            onClose?.();
          }}
          onSubmit={onSubmit}
          {...props}
        >
          {children ?? (
            <>
              <label>
                Name <input />
              </label>
              <label>
                Notes <textarea />
              </label>
            </>
          )}
        </SlideOver>
      ) : null}
    </>
  );
}

async function setup(props: Props = {}) {
  const onSubmit = vi.fn();
  const onClose = vi.fn();
  render(<NewDeal onSubmit={onSubmit} onClose={onClose} {...props} />);
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  return { onSubmit, onClose, dialog: screen.getByRole("dialog", { name: "New deal" }) };
}

test("it opens as a modal named by its title, with focus in the first field", async () => {
  const { dialog } = await setup();
  expect(dialog).toHaveAttribute("aria-modal", "true");
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveFocus();
});

test("a field marked to autofocus gets focus instead of the first", async () => {
  await setup({
    children: (
      <>
        <label>
          Name <input />
        </label>
        <label>
          Stage <select data-autofocus />
        </label>
      </>
    ),
  });
  expect(screen.getByRole("combobox", { name: "Stage" })).toHaveFocus();
});

test("Save submits", async () => {
  const { onSubmit } = await setup();
  await userEvent.click(screen.getByRole("button", { name: "Save" }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

test("the submit button can be relabelled", async () => {
  await setup({ submitLabel: "Log activity" });
  expect(screen.getByRole("button", { name: "Log activity" })).toBeInTheDocument();
});

test("Ctrl+Enter and Cmd+Enter save from inside any field", async () => {
  const { onSubmit } = await setup();
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
  expect(onSubmit).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("textbox", { name: "Notes" }));
  await userEvent.keyboard("{Meta>}{Enter}{/Meta}");
  expect(onSubmit).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue("");
});

test("Enter alone in a field saves the form", async () => {
  const { onSubmit } = await setup();
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).toHaveBeenCalledOnce();
});

test("while saving it says so and can't be saved twice", async () => {
  const { onSubmit } = await setup({ saving: true });
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await userEvent.keyboard("{Control>}{Enter}{/Control}");
  await userEvent.keyboard("{Enter}");
  expect(onSubmit).not.toHaveBeenCalled();
});

test("a save error shows at the top", async () => {
  await setup({ error: "Couldn't save the deal. Try again." });
  expect(screen.getByRole("alert")).toHaveTextContent("Couldn't save the deal. Try again.");
});

test("Esc closes it without saving and focus goes back to the button that opened it", async () => {
  const { onSubmit, onClose } = await setup();
  await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Fleet");
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledOnce();
  expect(onSubmit).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New deal" })).toHaveFocus();
});

test("Cancel and Close both close it", async () => {
  const { onClose } = await setup();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onClose).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("button", { name: "New deal" }));
  await userEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("a click beside the form doesn't close it, so nothing typed is lost", async () => {
  const { dialog, onClose } = await setup();
  await userEvent.type(screen.getByRole("textbox", { name: "Name" }), "Fleet");
  await userEvent.click(dialog.parentElement!);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Fleet");
});

test("Tab and Shift+Tab cycle through the form's controls only", async () => {
  await setup();
  const close = screen.getByRole("button", { name: "Close" });
  const save = screen.getByRole("button", { name: "Save" });
  close.focus();
  await userEvent.tab({ shift: true });
  expect(save).toHaveFocus();
  await userEvent.tab();
  expect(close).toHaveFocus();
});

test("after a click beside the form, Tab and Shift+Tab bring focus back into it", async () => {
  const { dialog } = await setup();
  await userEvent.click(dialog.parentElement!);
  expect(document.body).toHaveFocus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();

  await userEvent.click(dialog.parentElement!);
  await userEvent.tab({ shift: true });
  expect(screen.getByRole("button", { name: "Save" })).toHaveFocus();
});

test("Esc in an open date picker closes the picker first, then the form", async () => {
  function WithDate() {
    const [date, setDate] = useState<string | null>(null);
    return (
      <>
        <label htmlFor="close-date">Close date</label>
        <DateField id="close-date" value={date} onChange={setDate} />
      </>
    );
  }
  const { onClose } = await setup({ children: <WithDate /> });
  await userEvent.click(screen.getByPlaceholderText("dd.mm.yyyy"));
  expect(document.querySelector(".react-datepicker-popper")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(onClose).not.toHaveBeenCalled();
  expect(document.querySelector(".react-datepicker-popper")).not.toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledOnce();
});

describe("the save shortcut hint", () => {
  test("shows Ctrl on Windows and Linux", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("Win32");
    const { dialog } = await setup();
    expect(dialog).toHaveTextContent("Ctrl Enter to save");
  });

  test("shows the Cmd sign on a Mac", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("MacIntel");
    const { dialog } = await setup();
    expect(dialog).toHaveTextContent("⌘ Enter to save");
  });

  test("falls back to the user agent when the platform is blank", async () => {
    vi.spyOn(navigator, "platform", "get").mockReturnValue("");
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)");
    const { dialog } = await setup();
    expect(dialog).toHaveTextContent("⌘ Enter to save");
  });
});
