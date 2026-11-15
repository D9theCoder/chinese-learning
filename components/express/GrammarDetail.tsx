"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRightIcon, RestartIcon } from "@/components/icons";
import { StatusMark } from "@/components/ui/status-mark";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { ResultBand } from "@/components/ui/result-band";
import { T } from "@/components/ui/T";
import { SourceContent } from "@/components/source/SourceContent";
import { SourceDetails } from "@/components/source/SourceDetails";
import { PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { StudyActions } from "@/components/progress/StudyProgress";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { text } from "@/lib/corpus/content";
import { hasToneMarks } from "@/lib/corpus/pinyin";
import { buildSentenceChallenge, extractGrammarExamples } from "@/lib/express/grammar-examples";
import type { LearningEntry } from "@/lib/express/types";
import { cn } from "cn";
import { StepEngine } from "./StepEngine";
import { StudyAidBubbles } from "./StudyAidBubbles";
import { StudyAidGeChan } from "./StudyAidGeChan";
import { Failure, expressEntryFooterClass, expressGrammarDetailClass } from "./express-shared";

export function isPrintedPinyin(value: string | undefined) {
  return value !== undefined && hasToneMarks(value);
}

export function GrammarDetail({ entry }: { entry: LearningEntry }) {
  const t = useT();
  const study = useStudyMarks([entry.locator.itemId]);
  const { marks } = study;
  const pattern = text(entry.record.topic_zh) ?? t("Grammar point");
  const topicEn = text(entry.record.topic_en);

  const examples = useMemo(
    () => extractGrammarExamples(entry.record, entry.aids),
    [entry.record, entry.aids],
  );
  const challenge = useMemo(
    () => buildSentenceChallenge(examples, entry.locator.itemId),
    [examples, entry.locator.itemId],
  );

  const [exampleIndex, setExampleIndex] = useState(0);
  const [examplesComplete, setExamplesComplete] = useState(false);

  // Sentence builder state
  const [chosenIndices, setChosenIndices] = useState<number[]>([]);
  const [checkedOutcome, setCheckedOutcome] = useState<"correct" | "incorrect" | null>(null);

  const speakable = (value: string) => /\p{Script=Han}/u.test(value) && !/[.…]/u.test(value);

  const hasNonStandardExamples =
    entry.record.examples !== undefined &&
    entry.record.examples !== null &&
    (!Array.isArray(entry.record.examples) || entry.record.examples.length > 0) &&
    examples.length === 0;

  function toggleTile(bankIdx: number) {
    setCheckedOutcome(null);
    setChosenIndices((prev) =>
      prev.includes(bankIdx) ? prev.filter((item) => item !== bankIdx) : [...prev, bankIdx],
    );
  }

  function checkSentence() {
    if (!challenge) return;
    const built = chosenIndices.map((idx) => challenge.bankTokens[idx]).join("");
    const expected = challenge.answerTokens.join("");
    setCheckedOutcome(built === expected ? "correct" : "incorrect");
  }

  function resetSentence() {
    setChosenIndices([]);
    setCheckedOutcome(null);
  }

  return (
    <div className="grid gap-5">
      <Card className={cn(expressGrammarDetailClass, "express-grammar-detail")}>
        {study.error && <Failure message={study.error} retry={study.retry} />}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-(length:--type-title)">
            <HanziCells text={pattern} />
          </div>
          {marks[entry.locator.itemId]?.studied ? (
            <StatusMark state="done" className="study-state">
              <T>Studied</T>
            </StatusMark>
          ) : null}
        </div>
        {topicEn ? (
          <p className={isPrintedPinyin(topicEn) ? "pinyin m-0" : "meaning m-0 font-semibold"}>
            <PinyinText>{topicEn}</PinyinText>
          </p>
        ) : null}

        <SourceContent
          context={pattern}
          headingLevel={2}
          value={Object.fromEntries(
            Object.entries(entry.record).filter(
              ([key]) => !["id", "topic_zh", "topic_en", "examples"].includes(key),
            ),
          )}
          translations={entry.aids}
        />
        {!entry.english.text && (
          <p className="meaning muted m-0"><T>English explanation not supplied.</T></p>
        )}

        <StudyAidBubbles
          hanzi={pattern}
          pinyin={isPrintedPinyin(topicEn) ? topicEn : null}
          grammarId={entry.locator.itemId}
          bookId={entry.locator.bookId}
        />
        <StudyAidGeChan
          noteId={`grammar:${entry.locator.itemId}`}
          hanzi={pattern}
          pinyin={isPrintedPinyin(topicEn) ? topicEn : null}
          grammarId={entry.locator.itemId}
          bookId={entry.locator.bookId}
        />

        <div className={expressEntryFooterClass}>
          <span className="small muted">
            <T params={{ number: entry.locator.lessonNumber }}>{"Chapter {number} · App-classified grammar"}</T>
          </span>
          {entry.sourceHref && (
            <Button asChild variant="link">
              <Link href={entry.sourceHref}>
                <T>See in lesson</T>
                <ChevronRightIcon size={16} aria-hidden="true" />
              </Link>
            </Button>
          )}
        </div>
        <StudyActions
          id={entry.locator.itemId}
          label={pattern}
          mark={marks[entry.locator.itemId]}
          unavailable={study.isLoading || Boolean(study.error)}
          allowStudied
        />
        <SourceDetails source={entry.source} verification={entry.verification} id={entry.locator.itemId} />
      </Card>

      {examples.length > 0 ? (
        <section className="grid gap-3 express-grammar-examples">
          <h2 className="m-0 text-(length:--type-title)"><T>Source examples</T></h2>
          {examples.some((ex) => speakable(ex.hanzi)) ? <PronunciationNotice /> : null}
          <StepEngine
            steps={examples}
            index={exampleIndex}
            onIndexChange={setExampleIndex}
            completed={examplesComplete}
            onCompleteChange={setExamplesComplete}
            cellStates={examples.map(() => (marks[entry.locator.itemId]?.studied ? "finished" : "pending"))}
            unitLabel={t("Example")}
            getSourceHref={() => entry.sourceHref}
            recap={{
              title: t("Examples complete"),
              summary: t("Explored {count} source examples for {pattern}.", {
                count: examples.length,
                pattern,
              }),
            }}
            renderStep={(ex, idx) => (
              <div className="grid gap-2.5">
                {ex.context ? <p className="m-0 small muted">{ex.context}</p> : null}
                <div className="flex items-start justify-between gap-3.5 express-utterance">
                  <p className="m-0 zh text-(length:--type-chinese)" lang="zh-Hans">
                    {ex.hanzi}
                  </p>
                  {speakable(ex.hanzi) ? (
                    <SoundButton
                      id={`grammar-example:${entry.locator.itemId}:${idx}`}
                      hanzi={ex.hanzi}
                    />
                  ) : null}
                </div>
                <p className="m-0 pinyin">
                  <PinyinText>{ex.pinyin ?? t("Pinyin not supplied")}</PinyinText>
                </p>
                <p className="m-0 meaning">
                  {ex.translation ?? t("Meaning not supplied")}
                  {ex.isAid ? (
                    <span className="ml-2 small muted">· <T>English learning aid</T></span>
                  ) : null}
                </p>
                {ex.extra ? (
                  <SourceContent
                    context={`${pattern} · Example ${idx + 1}`}
                    value={ex.extra}
                    translations={entry.aids}
                  />
                ) : null}
                <StudyAidBubbles
                  hanzi={ex.hanzi}
                  pinyin={ex.pinyin}
                  grammarId={entry.locator.itemId}
                  bookId={entry.locator.bookId}
                />
              </div>
            )}
          />
        </section>
      ) : hasNonStandardExamples ? (
        <section className="express-grammar-examples">
          <h2><T>Source examples</T></h2>
          <SourceContent
            context={pattern}
            value={entry.record.examples}
            field="examples"
            translations={entry.aids}
          />
        </section>
      ) : null}

      {challenge ? (
        <section className="grid gap-3" aria-label={t("Build the sentence")}>
          <Card className="p-6 gap-4 max-xs:p-4.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="m-0 text-(length:--type-section)"><T>Build the sentence</T></h2>
              {entry.sourceHref ? (
                <Button asChild variant="link" size="sm">
                  <Link href={entry.sourceHref}>
                    <T>See in lesson</T>
                    <ChevronRightIcon size={15} aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
            </div>
            <p className="m-0 small muted">
              <T>Arrange the source words in order to match the pattern example.</T>
            </p>
            {challenge.translation ? (
              <p className="m-0 meaning">
                {challenge.translation}
                {challenge.isAid ? (
                  <span className="ml-2 small muted">· <T>English learning aid</T></span>
                ) : null}
              </p>
            ) : null}

            <div
              className="flex flex-wrap items-center gap-2 min-h-12 p-3 border border-dashed border-control-border rounded-(--radius-control) bg-muted/40"
              aria-label={t("Chosen order")}
            >
              {chosenIndices.length > 0 ? (
                chosenIndices.map((bankIdx, pos) => (
                  <ChoiceTile
                    key={`built-${bankIdx}-${pos}`}
                    variant="tile"
                    state={
                      checkedOutcome === "correct"
                        ? "correct"
                        : checkedOutcome === "incorrect"
                          ? "incorrect"
                          : "selected"
                    }
                    onClick={() => toggleTile(bankIdx)}
                  >
                    {challenge.bankTokens[bankIdx]}
                  </ChoiceTile>
                ))
              ) : (
                <span className="text-(length:--type-label) text-muted-foreground">
                  <T>Tap the word tiles below in order.</T>
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Word bank")}>
              {challenge.bankTokens.map((token, bankIdx) => {
                const used = chosenIndices.includes(bankIdx);
                return (
                  <ChoiceTile
                    key={`bank-${token}-${bankIdx}`}
                    variant="tile"
                    state={used ? "selected" : "default"}
                    disabled={used}
                    onClick={() => toggleTile(bankIdx)}
                  >
                    {token}
                  </ChoiceTile>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                disabled={chosenIndices.length === 0}
                onClick={checkSentence}
              >
                <T>Check sentence</T>
              </Button>
              {chosenIndices.length > 0 || checkedOutcome ? (
                <Button type="button" variant="ghost" onClick={resetSentence}>
                  <RestartIcon aria-hidden="true" />
                  <T>Clear</T>
                </Button>
              ) : null}
            </div>
          </Card>

          {checkedOutcome ? (
            <ResultBand
              outcome={checkedOutcome}
              message={
                checkedOutcome === "correct"
                  ? challenge.targetSentence
                  : t("Answer: {sentence}", { sentence: challenge.targetSentence })
              }
              action={
                checkedOutcome === "correct" ? (
                  <Button type="button" onClick={resetSentence}>
                    <T>Try again</T>
                  </Button>
                ) : (
                  <Button type="button" onClick={() => setCheckedOutcome(null)}>
                    <T>Keep editing</T>
                  </Button>
                )
              }
              secondaryAction={
                checkedOutcome === "incorrect" ? (
                  <Button type="button" variant="secondary" onClick={resetSentence}>
                    <T>Clear</T>
                  </Button>
                ) : undefined
              }
            />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
