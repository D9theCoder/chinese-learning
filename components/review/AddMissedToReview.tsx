"use client";
import { useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuizWord } from "@/lib/quiz/types";
import { T } from "@/components/ui/T";

/** An explicit hand-off from a quiz run to spaced review; nothing is enrolled without this tap. */
export function AddMissedToReview({ words }: { words: QuizWord[] }) {
  const [state, setState] = useState<{ status: "idle" | "busy" | "done" | "failed"; added?: number }>({
    status: "idle",
  });
  async function add() {
    setState({ status: "busy" });
    try {
      const response = await fetch("/api/corpus/express", { headers: { accept: "application/json" } });
      if (!response.ok) throw new Error(String(response.status));
      const { corpus_revision: revision } = (await response.json()) as { corpus_revision: string };
      const { enrollVocabularyBatch } = await import("@/lib/review/fsrs");
      const added = await enrollVocabularyBatch(
        words.map((word) => ({ id: word.id, hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning })),
        revision,
      );
      setState({ status: "done", added: added.length });
    } catch {
      setState({ status: "failed" });
    }
  }
  if (state.status === "done")
    return (
      <p className="mt-3 mb-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-1" role="status">
        {state.added
          ? `${state.added} ${state.added === 1 ? "word" : "words"} added to review.`
          : "These words are already in review."}
        <Link href="/review" className="font-semibold text-(color:--quiz-gold) underline underline-offset-4">
          <T>Open review</T>
        </Link>
      </p>
    );
  return (
    <div className="mt-3 grid justify-items-center gap-1.5">
      <Button variant="secondary" disabled={state.status === "busy"} onClick={() => void add()}>
        <History aria-hidden="true" />
        <T>Add</T> {words.length === 1 ? "this word" : `these ${words.length} words`} <T>to review</T>
      </Button>
      {state.status === "failed" ? (
        <p className="m-0 text-(length:--type-label)" role="alert">
          <T>The words could not be added. Check your connection and browser storage, then retry.</T>
        </p>
      ) : null}
    </div>
  );
}
