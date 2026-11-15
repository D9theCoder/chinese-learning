// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Button } from "@/components/ui/button";
import { ResultBand } from "@/components/ui/result-band";

afterEach(() => cleanup());

describe("ResultBand", () => {
  it("renders the correct outcome with a seal stamp, message, live region, and next action", () => {
    const onNext = vi.fn();
    const { container } = render(
      <ResultBand
        outcome="correct"
        message={<p>Nǐ hǎo means hello.</p>}
        action={<Button onClick={onNext}>Continue</Button>}
      />,
    );

    const band = container.querySelector('[data-slot="result-band"]');
    expect(band?.getAttribute("data-outcome")).toBe("correct");
    expect(container.querySelector('[data-slot="seal"]')).not.toBeNull();

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.getAttribute("aria-atomic")).toBe("true");
    expect(status.textContent).toContain("Correct");
    expect(status.textContent).toContain("Nǐ hǎo means hello.");

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("renders the incorrect outcome without a seal and supports custom heading, secondary action, and politeness", () => {
    const onRetry = vi.fn();
    const onNext = vi.fn();
    const { container } = render(
      <ResultBand
        outcome="incorrect"
        heading="Check the tone"
        message="The answer is 好."
        live="assertive"
        secondaryAction={
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        }
        action={<Button onClick={onNext}>Continue</Button>}
      />,
    );

    const band = container.querySelector('[data-slot="result-band"]');
    expect(band?.getAttribute("data-outcome")).toBe("incorrect");
    expect(container.querySelector('[data-slot="seal"]')).toBeNull();

    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("assertive");
    expect(status.textContent).toContain("Check the tone");
    expect(status.textContent).toContain("The answer is 好.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it("can suppress the seal on correct answers when requested", () => {
    const { container } = render(
      <ResultBand outcome="correct" seal={false} action={<Button>Continue</Button>} />,
    );
    expect(container.querySelector('[data-slot="seal"]')).toBeNull();
  });
});
