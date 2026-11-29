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
    expect(currentBossAnchors().get(anchorElement())).toEqual({
      planetId: "hsk-1",
      chapter: "r01",
      shadow: false,
      pose: "triumphant",
      shield: null,
      intro: false,
      reaction: null,
    });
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

  it("hands the stage the shield's burn count, the intro and each reveal beat, never an answer", () => {
    const { rerender } = render(<BossStage planetId="hsk-1" shield={{ count: 10, cracked: 0 }} intro />);
    expect(currentBossAnchors().get(anchorElement())).toMatchObject({ shield: { count: 10, cracked: 0 }, intro: true, reaction: null });
    rerender(<BossStage planetId="hsk-1" shield={{ count: 10, cracked: 3 }} />);
    expect(currentBossAnchors().get(anchorElement())).toMatchObject({ shield: { count: 10, cracked: 3 }, intro: false });
    rerender(<BossStage planetId="hsk-1" shield={{ count: 10, cracked: 10 }} reaction={{ kind: "partial", beat: 4 }} />);
    expect(currentBossAnchors().get(anchorElement())?.reaction).toEqual({ kind: "partial", beat: 4 });
    // The still keeps its own jolt for the beat, for when the 3D boss is not painted.
    expect(document.querySelector('.boss-react[data-react="partial"][data-beat="0"]')).toBeTruthy();
  });

  it("lets go of its square when it leaves", () => {
    const { unmount } = render(<BossStage planetId="hsk-1" />);
    expect(currentBossAnchors().size).toBe(1);
    unmount();
    expect(currentBossAnchors().size).toBe(0);
  });
});
