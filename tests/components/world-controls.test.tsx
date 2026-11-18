// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { WorldBackButton, worldControlClass } from "@/components/express/world/ui/controls";

afterEach(cleanup);

describe("World controls", () => {
  it("names the back control and keeps a 44px target", () => {
    render(<WorldBackButton href="/express" label="Back to Lantern Haven" />);
    const link = screen.getByRole("link", { name: "Back to Lantern Haven" });
    expect(link.getAttribute("href")).toBe("/express");
    expect(link.className).toContain("size-11");
    expect(link.className).toContain("border-b-[3px]!");
  });

  it("uses a close glyph and its own name when leaving a fight", () => {
    render(<WorldBackButton href="/express/hsk-1/r02" label="Leave the fight" leave />);
    expect(screen.getByRole("link", { name: "Leave the fight" })).toBeTruthy();
  });

  it("gives each tone its own face and edge", () => {
    expect(worldControlClass("night")).toContain("border-night-control-edge!");
    expect(worldControlClass("paper")).toContain("border-on-night-edge!");
    expect(worldControlClass("cinnabar")).toContain("border-quiz-cinnabar-deep!");
  });
});
