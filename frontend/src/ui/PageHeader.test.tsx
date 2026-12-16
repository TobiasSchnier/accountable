import { render, screen } from "@testing-library/react";
import { PageHeader } from "./PageHeader";

test("the title is the page heading", () => {
  render(<PageHeader title="Deals" />);
  expect(screen.getByRole("heading", { level: 1, name: "Deals" })).toBeInTheDocument();
});

test("a subtitle and actions show beside the title", () => {
  render(<PageHeader title="Northwind Traders" subtitle="Retail" actions={<button>New deal</button>} />);
  expect(screen.getByText("Retail")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New deal" })).toBeInTheDocument();
});
