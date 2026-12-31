"use client";
import { expressUrl } from "@/lib/express/routes";
import { useState } from "react";
import Link from "next/link";
import { ReviewIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import type { QuizWord } from "@/lib/quiz/types";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";

/** An explicit hand-off from a quiz run to spaced review; nothing is enrolled without this tap. */
export function AddMissedToReview({ words }: { words: QuizWord[] }) {
  const t = useT();
  const [state, setState] = useState<{ status: "idle" | "busy" | "done" | "failed"; added?: number }>({
    status: "idle",
  });
  async function add() {
    setState({ status: "busy" });
    try {
      const response = await fetch(expressUrl({ kind: "overview" }), { headers: { accept: "application/json" } });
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
          : t("These words are already in review.")}
        <Link href="/review" className="font-semibold text-(color:--quiz-gold) underline underline-offset-4">
          <T>Open review</T>
        </Link>
      </p>
    );
  return (
    <div className="mt-3 grid justify-items-center gap-1.5">
      <Button variant="secondary" disabled={state.status === "busy"} onClick={() => void add()}>
        <ReviewIcon aria-hidden="true" />
        <T params={{ count: words.length }}>{words.length === 1 ? t("Add this word to review") : t("Add these {count} words to review")}</T>
      </Button>
      {state.status === "failed" ? (
        <p className="m-0 text-(length:--type-label)" role="alert">
          <T>The words could not be added. Check your connection and that this browser can save site data, then retry.</T>
        </p>
      ) : null}
    </div>
  );
}
