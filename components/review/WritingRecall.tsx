"use client";
import { corpusUrl } from "@/lib/corpus/urls";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { ReviewCard } from "@/lib/storage/db.client";
import { writingCue } from "@/lib/review/writing-cue";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PinyinText } from "@/components/ui/pinyin-text";
import { StudyAlert } from "@/components/ui/study-alert";
import { useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const StrokePractice = dynamic(() => import("@/components/writing/StrokePractice"), {
  ssr: false,
  loading: () => <LoadingPractice />,
});

function LoadingPractice() {
  const t = useT();
  return <Skeleton className="data-[slot=skeleton]:h-50" aria-label={t("Loading writing practice…")} />;
}

export default function WritingRecall({
  card,
  revealed,
  onReveal,
}: {
  card: ReviewCard;
  revealed: boolean;
  onReveal: () => void;
}) {
  const t = useT();
  const tStable = useStableT();
  const [retry, setRetry] = useState(0);
  const [resource, setResource] = useState<
    { cue: NonNullable<ReturnType<typeof writingCue>> } | { error: string } | null
  >(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch(corpusUrl.item(card.sourceItemId), {
      signal: abort.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Source unavailable");
        const envelope = await response.json();
        if (abort.signal.aborted) return;
        const cue =
          envelope.corpus_revision === card.corpusRevision ? writingCue(envelope.data, card.front) : null;
        setResource(
          cue
            ? { cue }
            : {
                error:
                  tStable("This card has no pinyin or meaning to write from. Switch to Guided to practise it."),
              },
        );
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setResource({
            error: tStable("This word's pinyin and meaning need a connection. Reconnect and retry, or switch to Guided."),
          });
      });
    return () => abort.abort();
  }, [card.sourceItemId, card.front, card.corpusRevision, retry, tStable]);
  if (!resource)
    return (
      <div role="status" aria-label={t("Loading the word")}>
        <Skeleton />
        <Skeleton />
      </div>
    );
  if ("error" in resource)
    return (
      <StudyAlert variant="error">
        <p>{resource.error}</p>
        <Button
          variant="secondary"
          onClick={() => {
            setResource(null);
            setRetry((value) => value + 1);
          }}
        >
          <T>Retry</T>
        </Button>
      </StudyAlert>
    );
  return (
    <div className="my-4.5 writing-recall">
      <p data-review-start tabIndex={-1}>
        <T params={{ position: resource.cue.position, total: resource.cue.length }}>{resource.cue.length === 1 ? t("Write the character in this word.") : t("Write character {position} of {total} in this word.")}</T>
      </p>
      <p className="text-(length:--type-section)">
        <strong><T>Meaning:</T></strong> {resource.cue.meaning}
      </p>
      <p>
        <strong><T>Pinyin:</T></strong> <PinyinText>{resource.cue.pinyin}</PinyinText>
      </p>
      {revealed ? (
        <p
          className="text-(length:--type-review) text-center my-7 mx-0 font-[450] review-front"
          lang="zh-Hans"
        >
          {card.front}
        </p>
      ) : (
        <Button variant="secondary" onClick={onReveal}>
          <T>Show character</T>
        </Button>
      )}
      <StrokePractice
        character={card.front}
        sourceItemId={card.sourceItemId}
        revision={card.corpusRevision}
        blind
        answerVisible={revealed}
        allowEnrollment={false}
      />
      <p className="small muted">
        <T>Finish or show the character, then rate how well you recalled it. Stroke feedback does not change your rating.</T>
      </p>
    </div>
  );
}
