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
    expect(screen.getByRole("tab", { name: "A" }).getAttribute("data-state")).toBe("active");
  });
});

describe("Confetti", () => {
  it("draws the requested pieces and finishes once, even across re-renders", () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const { container, rerender } = render(<Confetti count={12} onDone={() => done()} />);
    expect((container.firstChild as HTMLElement).children).toHaveLength(12);
    expect((container.firstChild as HTMLElement).getAttribute("aria-hidden")).toBe("true");
    act(() => vi.advanceTimersByTime(1500));
    rerender(<Confetti count={12} onDone={() => done()} />);
    act(() => vi.advanceTimersByTime(800));
    expect(done).toHaveBeenCalledTimes(1);
  });
});
