"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CheckIcon, ChevronRightIcon, RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Seal } from "@/components/ui/seal";
import { T } from "@/components/ui/T";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { buildSentenceChallenge, extractGrammarExamples } from "@/lib/express/grammar-examples";
import { worldHref } from "@/lib/express/routes";
import type { WorldGrammarPoint } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { isSpeakableHanzi, useSentenceChallenge } from "./material-helpers";

/** One grammar point row on `/express/grammar` with examples and an inline sentence builder. */
export function GrammarPointCard({
  point,
  studied,
  studyBusy,
  onToggleStudied,
}: {
  point: WorldGrammarPoint;
  studied: boolean;
  studyBusy: boolean;
  onToggleStudied: (id: string) => void;
}) {
  const t = useT();
  const examples = useMemo(
    () => extractGrammarExamples(point.entry.record, point.entry.aids),
    [point.entry.record, point.entry.aids],
  );
  const previewExamples = examples.slice(0, 2);
  const challenge = useMemo(
    () => buildSentenceChallenge(examples, point.pointId),
    [examples, point.pointId],
  );

  const { chosenIndices, checkedOutcome, builtSentence, toggleTile, checkSentence, resetSentence } =
    useSentenceChallenge(challenge);
  const [revealedCheck, setRevealedCheck] = useState(false);

  const detailHref = `/express/grammar/${point.category}/${point.pointId}?book=${encodeURIComponent(point.bookId)}`;
  const regionHref =
    point.regionOrder !== null
      ? worldHref({ kind: "region", planetId: point.planetId, order: point.regionOrder })
      : null;

  return (
    <article className="grid gap-3 py-5" data-studied={studied}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 grid gap-1">
          <div className="text-(length:--type-section)">
            <HanziCells text={point.pattern} />
          </div>
          {point.gloss ? (
            <p className="m-0 font-medium">{point.gloss}</p>
          ) : (
            <p className="m-0 text-muted-foreground"><T>English explanation not supplied.</T></p>
          )}
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            <T params={{ number: point.lessonNumber }}>{"Chapter {number}"}</T>
            {point.glossProvenance === "learning_aid" ? ` · ${t("English learning aid")}` : ""}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="shrink-0"
          aria-pressed={studied}
          disabled={studyBusy}
          aria-label={studied ? t("Mark {pattern} unstudied", { pattern: point.pattern }) : t("Mark {pattern} studied", { pattern: point.pattern })}
          onClick={() => onToggleStudied(point.pointId)}
        >
          {studied ? <Seal data-size="sm" /> : <CheckIcon size={16} aria-hidden="true" />}
          <span>{studied ? t("Studied") : t("Mark studied")}</span>
        </Button>
      </div>

      {point.rationale ? (
        <p className="m-0 text-(length:--type-label) text-muted-foreground">{point.rationale}</p>
      ) : null}

      {previewExamples.length > 0 ? (
        <div className="grid gap-2.5">
          {previewExamples.map((ex, idx) => (
            <div key={ex.id} className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 grid gap-0.5">
                {ex.context ? <p className="m-0 text-(length:--type-micro) text-muted-foreground">{ex.context}</p> : null}
                <p className="m-0 zh text-(length:--type-section)" lang="zh-Hans">
                  {ex.hanzi}
                </p>
                {ex.pinyin ? (
                  <p className="m-0 pinyin text-(length:--type-label)">
                    <PinyinText>{ex.pinyin}</PinyinText>
                  </p>
                ) : null}
                {ex.translation ? (
                  <p className="m-0 text-(length:--type-label) text-muted-foreground">
                    {ex.translation}
                    {ex.isAid ? ` · ${t("English learning aid")}` : ""}
                  </p>
                ) : null}
              </div>
              {isSpeakableHanzi(ex.hanzi) ? (
                <SoundButton id={`world-grammar:${point.pointId}:${idx}`} hanzi={ex.hanzi} />
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="m-0 text-(length:--type-label) font-semibold">
            <T>Try it</T>
          </p>
          {challenge?.translation ? (
            <span className="text-(length:--type-label) text-muted-foreground">{challenge.translation}</span>
          ) : null}
        </div>

        {challenge ? (
          <>
            <p className="m-0 zh min-h-7 text-(length:--type-section)" lang="zh-Hans" aria-live="polite">
              {builtSentence || <span className="text-(length:--type-label) text-muted-foreground"><T>Tap the word tiles in order</T></span>}
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={t("Word bank for {pattern}", { pattern: point.pattern })}
            >
              {challenge.bankTokens.map((token, idx) => {
                const selected = chosenIndices.includes(idx);
                return (
                  <ChoiceTile
                    key={`${point.pointId}-tok-${idx}`}
                    variant="tile"
                    state={selected ? "selected" : "default"}
                    aria-pressed={selected}
                    onClick={() => toggleTile(idx)}
                  >
                    <span className="zh" lang="zh-Hans">{token}</span>
                  </ChoiceTile>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={chosenIndices.length === 0}
                onClick={checkSentence}
              >
                <T>Check sentence</T>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={chosenIndices.length === 0 && checkedOutcome === null}
                onClick={resetSentence}
              >
                <RestartIcon size={15} aria-hidden="true" />
                <T>Reset</T>
              </Button>
            </div>
            {checkedOutcome ? (
              <p
                className="m-0 flex items-center gap-2 text-(length:--type-label) font-semibold"
                role="status"
              >
                {checkedOutcome === "correct" ? (
                  <>
                    <Seal data-size="sm" />
                    <span><T>Correct</T></span>
                  </>
                ) : (
                  <span>
                    <T params={{ answer: challenge.answerTokens.join("") }}>{"Not quite · target: {answer}"}</T>
                  </span>
                )}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {revealedCheck ? (
              <p className="m-0 text-(length:--type-label)" role="status">
                {previewExamples[0]?.hanzi ? (
                  <>
                    <span className="zh mr-2" lang="zh-Hans">{previewExamples[0].hanzi}</span>
                    {previewExamples[0].translation ? (
                      <span className="text-muted-foreground">{previewExamples[0].translation}</span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-muted-foreground">{point.gloss ?? point.pattern}</span>
                )}
              </p>
            ) : (
              <span className="text-(length:--type-label) text-muted-foreground">
                <T>Recall the meaning and check this pattern.</T>
              </span>
            )}
            <Button type="button" size="sm" variant="secondary" onClick={() => setRevealedCheck((prev) => !prev)}>
              {revealedCheck ? <T>Hide answer</T> : <T>Show answer</T>}
            </Button>
          </div>
        )}
      </div>

      <p className="m-0 flex flex-wrap gap-x-4 text-(length:--type-label)">
        {regionHref ? (
          <Button asChild variant="link" className="h-auto min-h-11 p-0!">
            <Link href={regionHref}>{point.regionTitle ?? t("Open region")}</Link>
          </Button>
        ) : null}
        <Button asChild variant="link" className="h-auto min-h-11 p-0!">
          <Link href={detailHref}>
            <T>Worked detail</T>
            <ChevronRightIcon size={16} aria-hidden="true" />
          </Link>
        </Button>
      </p>
    </article>
  );
}
