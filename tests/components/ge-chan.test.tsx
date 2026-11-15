// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GeChan } from "@/components/express/GeChan";
import { clueFor } from "@/components/quiz/QuizClue";
import { LanguageProvider } from "@/lib/i18n/LanguageProvider";
import type { ChoiceQuestion } from "@/lib/quiz/types";

afterEach(() => vi.useRealTimers());

const note = (onLeave: (reason: string) => void) => (
  <LanguageProvider>
    <GeChan eyebrow="Clue" title="A note" label="Note" announcement="A note" visibleMs={1000} onLeave={onLeave} />
  </LanguageProvider>
);

describe("GeChan", () => {
  it("always shows a dismiss button and reports it", () => {
    vi.useFakeTimers();
    const onLeave = vi.fn();
    render(note(onLeave));
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Ge-chan" }));
    act(() => void vi.advanceTimersByTime(300));
    expect(onLeave).toHaveBeenCalledWith("dismissed");
  });

  it("leaves by itself after its visible time", () => {
    vi.useFakeTimers();
    const onLeave = vi.fn();
    render(note(onLeave));
    act(() => void vi.advanceTimersByTime(1300));
    expect(onLeave).toHaveBeenCalledWith("timeout");
  });
});

describe("clueFor", () => {
  const question = (extra: Partial<ChoiceQuestion> = {}) =>
    ({
      kind: "choice", id: "q", lessonNumber: 1, prompt: "p", promptPinyin: null, audio: null, tag: null,
      difficulty: 1, choiceLang: "en", choices: ["a", "b"], answer: 0, explanation: null,
      words: [{ id: "w", hanzi: "你好", pinyin: "nǐ hǎo", meaning: "hello", lessonNumber: 1 }],
      promptZh: "你好", ...extra,
    }) as ChoiceQuestion;
  it("gives the source pinyin on Easy and Medium Choose the meaning only", () => {
    expect(clueFor({ mode: "choice", difficulty: "medium" }, question())).toEqual({ pinyin: "nǐ hǎo" });
    expect(clueFor({ mode: "choice", difficulty: "easy" }, question({ choiceLang: "zh", promptZh: null }))).toBeNull();
    expect(clueFor({ mode: "choice", difficulty: "easy" }, question({ promptZh: "你好吗？" }))).toBeNull();
    expect(clueFor({ mode: "choice", difficulty: "hard" }, question())).toBeNull();
    expect(clueFor({ mode: "listen", difficulty: "easy" }, question())).toBeNull();
    expect(clueFor({ mode: "choice", difficulty: "easy" }, question({ promptPinyin: "nǐ" }))).toBeNull();
  });
});
