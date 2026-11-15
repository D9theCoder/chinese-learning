// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

afterEach(cleanup);
import { StatusMark } from "@/components/ui/status-mark";
import { StudyAlert } from "@/components/ui/study-alert";

describe("StatusMark", () => {
  it("states the status in words beside a decorative mark, with no pill", () => {
    const { container } = render(<StatusMark state="done">Studied</StatusMark>);
    const mark = container.querySelector('[data-slot="status-mark"]');
    expect(mark?.getAttribute("data-state")).toBe("done");
    expect(screen.getByText("Studied")).toBeTruthy();
    expect(container.querySelector('[data-slot="seal"]')?.getAttribute("aria-hidden")).toBe("true");
    expect(container.querySelector('[data-slot="badge"]')).toBeNull();
  });

  it("draws a different shape per state", () => {
    const shapes = (["progress", "done", "clean", "flagged", "partial"] as const).map((state) => {
      const { container, unmount } = render(<StatusMark state={state}>words</StatusMark>);
      const html = container.querySelector('[data-slot="status-mark"]')!.firstElementChild!.outerHTML;
      unmount();
      return html;
    });
    expect(new Set(shapes).size).toBe(5);
  });
});

describe("StudyAlert levels", () => {
  it("renders helper text without a box", () => {
    const { container } = render(<StudyAlert variant="helper">Up to 30 results</StudyAlert>);
    expect(container.querySelector('[data-slot="alert"]')).toBeNull();
    expect(screen.getByRole("status").textContent).toBe("Up to 30 results");
  });

  it("renders a note with a tone medallion and a bold lead", () => {
    const { container } = render(<StudyAlert variant="warning" title="Partial content">Only the start.</StudyAlert>);
    const note = container.querySelector('[data-slot="alert"]');
    expect(note?.getAttribute("data-tone")).toBe("warning");
    expect(note?.querySelector(".study-alert-medallion")).toBeTruthy();
    expect(screen.getByText("Partial content").tagName).toBe("STRONG");
  });

  it("keeps role=alert for blocking errors", () => {
    render(<StudyAlert variant="error">Could not save.</StudyAlert>);
    expect(screen.getByRole("alert").getAttribute("data-tone")).toBe("error");
  });
});
