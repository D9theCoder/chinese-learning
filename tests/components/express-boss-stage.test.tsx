// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render } from "@testing-library/react";
import { BossStage } from "@/components/express/world/boss/BossStage";
import { currentBossAnchors, setBossPainted } from "@/components/express/world/stage/planet-anchors";

afterEach(() => cleanup());

const anchorElement = () => [...currentBossAnchors().keys()][0];

describe("BossStage", () => {
  it("marks its square for the stage and shows the boss's still until the stage paints it", () => {
    const { container } = render(<BossStage planetId="hsk-1" pose="triumphant" />);
    const stage = container.querySelector("[data-boss-stage]")!;
    expect(stage.getAttribute("data-boss-art")).toBe("hsk-1");
    expect(stage.getAttribute("data-state")).toBe("triumphant");
    expect(currentBossAnchors().get(anchorElement())).toEqual({ planetId: "hsk-1", shadow: false, pose: "triumphant" });
    // The still inside carries no markers of its own, so each screen has one boss to find.
    expect(container.querySelectorAll("[data-boss-art]")).toHaveLength(1);
    expect(container.querySelector('[data-boss-still="active"]')).toBeTruthy();

    act(() => setBossPainted(anchorElement(), true));
    expect(container.querySelector("[data-boss-still]")).toBeNull();
    expect(stage.hasAttribute("data-painted")).toBe(true);

    act(() => setBossPainted(anchorElement(), false));
    expect(container.querySelector('[data-boss-still="active"]')).toBeTruthy();
  });

  it("shows the redeemed still once beaten, and the shadow's in a duel", () => {
    const { container, rerender } = render(<BossStage planetId="hsk-1" pose="defeated" />);
    expect(container.querySelector('[data-boss-still="defeated"]')).toBeTruthy();
    rerender(<BossStage planetId="hsk-1" shadow />);
    expect(container.querySelector('[data-boss-still="shadow"]')).toBeTruthy();
    const stage = container.querySelector("[data-boss-stage]")!;
    expect(stage.getAttribute("data-boss-shadow")).toBe("hsk-1");
    expect(stage.hasAttribute("data-boss-art")).toBe(false);
    expect(currentBossAnchors().get(anchorElement())?.shadow).toBe(true);
  });

  it("lets go of its square when it leaves", () => {
    const { unmount } = render(<BossStage planetId="hsk-1" />);
    expect(currentBossAnchors().size).toBe(1);
    unmount();
    expect(currentBossAnchors().size).toBe(0);
  });
});
