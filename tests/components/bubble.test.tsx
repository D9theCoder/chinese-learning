// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Bubble } from "@/components/ui/bubble";

afterEach(() => cleanup());

describe("Bubble", () => {
  it("opens on tap (not hover), displays Study tip attribution, and dismisses with focus restoration", () => {
    render(
      <Bubble>
        <p>Two third tones shift the first to a second tone in speech.</p>
      </Bubble>,
    );

    const trigger = screen.getByRole("button", { name: "Study tip" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");

    // Hovering alone must never open the popover.
    fireEvent.mouseEnter(trigger);
    fireEvent.pointerOver(trigger);
    expect(screen.queryByText(/Two third tones/)).toBeNull();

    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Study tip")).toBeTruthy();
    expect(screen.getByText("Two third tones shift the first to a second tone in speech.")).toBeTruthy();

    const close = screen.getByRole("button", { name: "Close study tip" });
    expect(close.getAttribute("data-slot")).toBe("button");
    expect(close.hasAttribute("data-bubble-close")).toBe(true);
    fireEvent.click(close);
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/Two third tones/)).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("supports Escape dismissal, custom labels, custom attribution, and controlled open state", () => {
    const onOpenChange = vi.fn();
    render(
      <Bubble
        label="Tone note for 你好"
        triggerLabel="Tone note"
        attribution="Tone change · Study tip"
        open={true}
        onOpenChange={onOpenChange}
      >
        <p>Spoken as ní hǎo.</p>
      </Bubble>,
    );

    expect(screen.getByRole("button", { name: "Tone note for 你好" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Tone note")).toBeTruthy();
    expect(screen.getByText("Tone change · Study tip")).toBeTruthy();
    expect(screen.getByText("Spoken as ní hǎo.")).toBeTruthy();

    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
