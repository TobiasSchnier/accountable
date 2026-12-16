import { render, screen } from "@testing-library/react";
import { ChartTooltip } from "./ChartTooltip";

test("a hovered point shows its title and each line", () => {
  render(<ChartTooltip active title="Dec 26" lines={["€45,250", "3 deals won"]} />);
  expect(screen.getByText("Dec 26")).toBeInTheDocument();
  expect(screen.getByText("€45,250")).toBeInTheDocument();
  expect(screen.getByText("3 deals won")).toBeInTheDocument();
});

test("nothing shows while no point is hovered", () => {
  const { container } = render(<ChartTooltip active={false} title="Dec 26" lines={["€45,250"]} />);
  expect(container).toBeEmptyDOMElement();
});
