"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { T } from "@/components/ui/T";
import { NO_INK, type Ink } from "@/lib/review/ink";
import { useWordInk } from "@/lib/review/use-ink";
import { splitWords } from "@/lib/lessons/split-words";

type LessonInk = { words: readonly string[]; ink: ReadonlyMap<string, Ink> };
const LessonInkContext = createContext<LessonInk | null>(null);

/** Gives a lesson's texts the ink of the words that lesson teaches. */
export function LessonInkProvider({ words, children }: { words: readonly string[]; children: ReactNode }) {
  const ink = useWordInk();
  const value = useMemo(() => (ink ? { words, ink } : null), [words, ink]);
  return <LessonInkContext value={value}>{children}</LessonInkContext>;
}

/** The ink step of one word, or undefined outside a lesson and while the records load. */
export function useInkStep() {
  const lesson = useContext(LessonInkContext);
  return (word: string) => (lesson ? (lesson.ink.get(word) ?? NO_INK).step : undefined);
}

/** Says what red means, under a text that has red words in it. */
export function InkNote() {
  return useContext(LessonInkContext) ? (
    <p className="ink-note">
      <T>Red words belong to this lesson. They lose the red as you recall them in Review.</T>
    </p>
  ) : null;
}

/** Printed Chinese, with each word the lesson teaches in its ink. The text itself is unchanged. */
export function InkText({ children }: { children: string }) {
  const lesson = useContext(LessonInkContext);
  const parts = useMemo(() => (lesson ? splitWords(children, lesson.words) : null), [children, lesson]);
  if (!lesson || !parts) return children;
  return parts.map(({ text, word }, index) => {
    const step = word ? (lesson.ink.get(text) ?? NO_INK).step : 3;
    return step === 3 ? text : <span key={index} className="ink-word" data-ink={step}>{text}</span>;
  });
}
