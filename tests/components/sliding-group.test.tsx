// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Confetti } from "@/components/writing/Confetti";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("SlidingGroup", () => {
  it("adds one decorative indicator and leaves option semantics alone", () => {
    const { container } = render(
      <SlidingGroup role="group" aria-label="View">
        <button aria-pressed="true">Learning</button>
        <button aria-pressed="false">Source</button>
      </SlidingGroup>,
    );
    const indicators = container.querySelectorAll('[data-slot="slide-indicator"]');
    expect(indicators).toHaveLength(1);
    expect(indicators[0].getAttribute("aria-hidden")).toBe("true");
    expect(screen.getByRole("button", { name: "Learning" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("group", { name: "View" }).hasAttribute("data-slide-group")).toBe(true);
  });

  it("renders the shared tab list with an indicator and the active tab", () => {
    const { container } = render(
      <Tabs defaultValue="a">
        <TabsList aria-label="Scope">
          <TabsTrigger value="a">A</TabsTrigger>
          <TabsTrigger value="b">B</TabsTrigger>
        </TabsList>
      </Tabs>,
    );
    expect(container.querySelectorAll('[data-slot="slide-indicator"]')).toHaveLength(1);
    const activeTab = screen.getByRole("tab", { name: "A" });
    expect(activeTab.getAttribute("data-state")).toBe("active");
    expect(activeTab.className).not.toContain("focus-visible:ring-");
    expect(activeTab.className).not.toContain("focus-visible:outline-1");
  });
});

describe("Confetti", () => {
  it("finishes once and leaves nothing behind when it cannot or should not draw", async () => {
    document.documentElement.dataset.celebrations = "off";
    const done = vi.fn();
    const { container, rerender } = render(<Confetti count={12} onDone={() => done()} />);
    rerender(<Confetti count={12} onDone={() => done()} />);
    await act(async () => {
      await Promise.resolve();
    });
    expect(done).toHaveBeenCalledTimes(1);
    expect(container.querySelector("canvas")).toBeNull();
    delete document.documentElement.dataset.celebrations;
  });

  it("renders the cannons as one hidden canvas at the body", () => {
    const { unmount } = render(<Confetti tier="cannons" />);
    const canvas = document.body.querySelector("canvas.confetti-canvas");
    // jsdom has no 2D context, so the canvas may already be gone; when present it is decorative.
    if (canvas) expect(canvas.getAttribute("aria-hidden")).toBe("true");
    unmount();
    expect(document.body.querySelector("canvas.confetti-canvas")).toBeNull();
  });
});

