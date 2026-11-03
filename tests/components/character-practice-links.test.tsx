// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CharacterPracticeLinks } from "@/components/progress/StudyProgress";

describe("CharacterPracticeLinks", () => {
  it("links to the writing page by default", () => {
    render(<CharacterPracticeLinks word="学" />);
    expect(screen.getByRole("link", { name: "Practice writing 学" }).getAttribute("href")).toContain("/writing");
    cleanup();
  });

  it("opens practice in place when onPractice is supplied", () => {
    const onPractice = vi.fn();
    render(<CharacterPracticeLinks word="学习" onPractice={onPractice} />);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
    fireEvent.click(screen.getByRole("button", { name: "Practice writing 习" }));
    expect(onPractice).toHaveBeenCalledWith("习");
    cleanup();
  });
});
