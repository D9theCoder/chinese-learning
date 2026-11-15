// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Progress } from "@/components/ui/progress";

afterEach(() => cleanup());

describe("Progress", () => {
  it("stamps seals only for finished cells and marks visited cells without stamping", () => {
    const { container } = render(
      <Progress
        cells
        value={1}
        max={4}
        cellStates={["visited", "finished", "pending", "pending"]}
        valueText="Step 1 of 4, 1 finished"
        aria-label="Step progress"
      />,
    );

    const bar = screen.getByRole("progressbar", { name: "Step progress" });
    expect(bar.getAttribute("aria-valuenow")).toBe("1");
    expect(bar.getAttribute("aria-valuetext")).toBe("Step 1 of 4, 1 finished");

    const cells = [...container.querySelectorAll<HTMLElement>('[data-slot="progress-cells"] .hanzi-cell')];
    expect(cells).toHaveLength(4);
    expect(cells.map((cell) => cell.getAttribute("data-state"))).toEqual([
      "visited",
      "finished",
      "pending",
      "pending",
    ]);

    expect(cells[0]?.querySelector('[data-slot="seal"]')).toBeNull();
    expect(cells[1]?.querySelector('[data-slot="seal"]')).not.toBeNull();
    expect(cells[2]?.querySelector('[data-slot="seal"]')).toBeNull();
    expect(cells[3]?.querySelector('[data-slot="seal"]')).toBeNull();
  });

  it("supports visited count fallback when cellStates is not given", () => {
    const { container } = render(
      <Progress
        cells
        value={1}
        visited={3}
        max={4}
        aria-label="Fallback cell progress"
      />,
    );

    const cells = [...container.querySelectorAll<HTMLElement>('[data-slot="progress-cells"] .hanzi-cell')];
    expect(cells.map((cell) => cell.getAttribute("data-state"))).toEqual([
      "finished",
      "visited",
      "visited",
      "pending",
    ]);
    expect(container.querySelectorAll('[data-slot="seal"]')).toHaveLength(1);
  });
});
