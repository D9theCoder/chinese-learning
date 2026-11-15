// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ChoiceTile } from "@/components/ui/choice-tile";

afterEach(() => cleanup());

describe("ChoiceTile", () => {
  it("renders default and selected states with pressed semantics and variant attributes", () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <ChoiceTile state="default" keyHint={1} onClick={onClick}>
        你好
      </ChoiceTile>,
    );

    const button = screen.getByRole("button", { name: "你好" });
    expect(button.getAttribute("data-slot")).toBe("choice-tile");
    expect(button.getAttribute("data-state")).toBe("default");
    expect(button.getAttribute("data-variant")).toBe("choice");
    expect(button.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <ChoiceTile state="selected" variant="tile" onClick={onClick}>
        你好
      </ChoiceTile>,
    );
    expect(button.getAttribute("data-state")).toBe("selected");
    expect(button.getAttribute("data-variant")).toBe("tile");
    expect(button.getAttribute("aria-pressed")).toBe("true");
  });

  it("exposes correct and incorrect cues via icons and descriptions without changing accessible name", () => {
    const { rerender, container } = render(<ChoiceTile state="correct">Hello</ChoiceTile>);

    const button = screen.getByRole("button", { name: "Hello" });
    expect(button.getAttribute("data-state")).toBe("correct");
    expect(button.getAttribute("aria-description")).toBe("Correct");
    expect(container.querySelector(".choice-tile-icon")?.getAttribute("aria-hidden")).toBe("true");

    rerender(<ChoiceTile state="incorrect">Goodbye</ChoiceTile>);
    const wrongButton = screen.getByRole("button", { name: "Goodbye" });
    expect(wrongButton.getAttribute("data-state")).toBe("incorrect");
    expect(wrongButton.getAttribute("aria-description")).toBe("Not quite");
    expect(container.querySelector(".choice-tile-icon")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("respects disabled state and omits aria-pressed when used as a radio option", () => {
    const onClick = vi.fn();
    render(
      <ChoiceTile disabled onClick={onClick}>
        Disabled option
      </ChoiceTile>,
    );
    const disabledButton = screen.getByRole("button", { name: "Disabled option" });
    expect(disabledButton.hasAttribute("disabled")).toBe(true);
    fireEvent.click(disabledButton);
    expect(onClick).not.toHaveBeenCalled();

    render(
      <ChoiceTile role="radio" aria-checked={true} state="selected">
        Radio option
      </ChoiceTile>,
    );
    const radio = screen.getByRole("radio", { name: "Radio option" });
    expect(radio.getAttribute("aria-checked")).toBe("true");
    expect(radio.hasAttribute("aria-pressed")).toBe(false);
  });
});
