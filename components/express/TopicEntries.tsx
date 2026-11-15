"use client";

import { useState } from "react";
import { partOfSpeechName } from "@/lib/corpus/part-of-speech";
import Link from "next/link";
import { ChevronRightIcon, ListIcon, RowsIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { VocabularyList } from "@/components/source/VocabularyList";
import { WordListCard } from "@/components/source/WordListCard";
import { SourceDetails } from "@/components/source/SourceDetails";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { CharacterPracticeLinks, StudyActions, WritingBadge } from "@/components/progress/StudyProgress";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { getWordWritingStatus, useWritingProgress } from "@/lib/progress/writing";
import { characters, object, text } from "@/lib/corpus/content";
import type { LearningEntry } from "@/lib/express/types";
import { cn } from "cn";
import { StepEngine } from "./StepEngine";
import { StudyAidBubbles } from "./StudyAidBubbles";
import { expressEntryFooterClass, expressGrammarDetailClass } from "./express-shared";

function topicGoalSummary(entries: readonly LearningEntry[], t: ReturnType<typeof useT>): string {
  const sentences = entries.filter((entry) => entry.locator.kind === "sentence").length;
  const words = entries.filter((entry) => entry.locator.kind === "word").length;
  const sentenceLabel =
    sentences === 1 ? t("{count} sentence", { count: sentences }) : t("{count} sentences", { count: sentences });
  const wordLabel = words === 1 ? t("{count} word", { count: words }) : t("{count} words", { count: words });
  if (sentences > 0 && words === 0) return sentenceLabel;
  if (words > 0 && sentences === 0) return wordLabel;
  return [sentences ? sentenceLabel : "", words ? wordLabel : ""].filter(Boolean).join(" · ");
}

/** Curated topic material: stepped goal-led experience by default, with optional list toggle. */
export function TopicEntries({
  entries,
  revision,
  returnTo,
  backToTopicsHref,
}: {
  entries: LearningEntry[];
  revision: string;
  returnTo: string;
  backToTopicsHref?: string;
}) {
  const t = useT();
  const [stepIndex, setStepIndex] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [viewMode, setViewMode] = useState<"step" | "list">("step");

  const study = useStudyMarks(entries.map((entry) => entry.locator.itemId));
  const { marks } = study;
  const writing = useWritingProgress(entries.flatMap((entry) => characters(text(entry.record.hanzi) ?? "")));
  const { progress } = writing;

  if (!entries.length) return null;

  const goalLabel = topicGoalSummary(entries, t);
  const studiedCount = entries.filter((entry) => marks[entry.locator.itemId]?.studied).length;

  return (
    <div className="grid gap-2">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex flex-1 flex-wrap items-center gap-1.5 min-w-0 text-(length:--type-label)">
          <Badge variant="secondary" className="px-1.5">{t("Goal")}</Badge>
          <span className="font-semibold text-primary whitespace-nowrap">{goalLabel}</span>
          {studiedCount > 0 ? (
            <span className="small muted tabular-nums">
              · <T params={{ done: studiedCount, total: entries.length }}>{"{done} of {total} studied"}</T>
            </span>
          ) : null}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="shrink-0 gap-1 px-2 has-[>svg]:px-1.5"
          onClick={() => setViewMode((prev) => (prev === "step" ? "list" : "step"))}
        >
          {viewMode === "step" ? <ListIcon aria-hidden="true" /> : <RowsIcon aria-hidden="true" />}
          {viewMode === "step" ? t("List view") : t("Step by step")}
        </Button>
      </div>

      {viewMode === "step" ? (
        <StepEngine
          steps={entries}
          index={stepIndex}
          onIndexChange={setStepIndex}
          completed={completed}
          onCompleteChange={setCompleted}
          cellStates={entries.map((entry) => {
            if (marks[entry.locator.itemId]?.studied) return "finished";
            if (entry.locator.kind === "word" && getWordWritingStatus(text(entry.record.hanzi) ?? "", progress) === "perfect") {
              return "finished";
            }
            return "pending";
          })}
          unitLabel={t("Entry")}
          getSourceHref={(entry) => entry.sourceHref}
          recap={{
            title: t("Topic complete"),
            summary: t("Completed {goal}. Listen again anytime or explore the next stop.", {
              goal: goalLabel,
            }),
            actions: backToTopicsHref ? (
              <Button asChild variant="default">
                <Link href={backToTopicsHref}>
                  <T>Back to topics</T>
                </Link>
              </Button>
            ) : undefined,
          }}
          renderStep={(entry) => {
            const hanzi = text(entry.record.hanzi) ?? "";
            const pinyin = text(entry.record.pinyin);
            const isWord = entry.locator.kind === "word";
            const pos = isWord ? text(entry.record.part_of_speech) : undefined;
            const wordDef = isWord ? text(object(entry.record.definitions).en) : undefined;
            const meaning = wordDef ?? entry.english.text;

            return (
              <div className="grid gap-3" data-study-item={entry.locator.itemId}>
                {entry.context && entry.context.length > 0 ? (
                  <div className="bg-vocabulary-hover py-3 px-4 rounded-(--radius) express-context">
                    <span className="small muted"><T>Previous source turn</T></span>
                    {entry.context.map((context) => (
                      <div key={context.locator.itemId} className="mt-1">
                        <p className="m-0 zh" lang="zh-Hans">{text(context.record.hanzi)}</p>
                        <p className="m-0 pinyin">
                          <PinyinText>{text(context.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                        </p>
                        <p className="m-0 meaning">{context.english.text ?? t("Meaning not supplied")}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="flex items-start justify-between gap-3.5 express-utterance">
                  <div className="min-w-0">
                    {isWord && Array.from(hanzi).length <= 4 ? (
                      <div className="text-(length:--type-lesson-title) mb-1.5">
                        <HanziCells text={hanzi} />
                      </div>
                    ) : (
                      <p className="m-0 zh text-(length:--type-chinese)" lang="zh-Hans">
                        {hanzi}
                      </p>
                    )}
                    <p className="m-0 mt-1 pinyin">
                      <PinyinText>{pinyin ?? t("Pinyin not supplied")}</PinyinText>
                    </p>
                  </div>
                  <SoundButton id={entry.locator.itemId} hanzi={hanzi} />
                </div>

                <p className="m-0 meaning">{meaning ?? t("Meaning not supplied")}</p>
                {pos ? <span className="text-(length:--type-label) text-muted-foreground">{partOfSpeechName(pos, t)}</span> : null}

                <StudyAidBubbles
                  hanzi={hanzi}
                  pinyin={pinyin}
                  itemId={entry.locator.itemId}
                  bookId={entry.locator.bookId}
                />

                <StudyActions
                  id={entry.locator.itemId}
                  label={hanzi || "entry"}
                  mark={marks[entry.locator.itemId]}
                  unavailable={study.isLoading || Boolean(study.error)}
                  allowStudied={!isWord}
                />

                <details className="sentence-writing">
                  <summary><T>Practice writing these characters</T></summary>
                  <WritingBadge status={getWordWritingStatus(hanzi, progress)} />
                  <CharacterPracticeLinks
                    word={hanzi}
                    sourceId={entry.locator.itemId}
                    returnTo={returnTo}
                  />
                </details>

                <div className={expressEntryFooterClass}>
                  <span className="small muted">
                    <T>Chapter</T> {entry.locator.lessonNumber}
                    {text(entry.record.speaker) ? ` · ${text(entry.record.speaker)}` : ""}
                    {entry.english.provenance === "learning_aid" ? ` · ${t("English learning aid")}` : ""}
                  </span>
                </div>

                <SourceDetails
                  source={entry.source}
                  verification={entry.verification}
                  id={entry.locator.itemId}
                />
              </div>
            );
          }}
        />
      ) : (
        <div className="grid gap-4">
          {entries.map((entry) =>
            entry.locator.kind === "word" ? (
              <WordListCard key={entry.locator.itemId}>
                <VocabularyList
                  pronunciation
                  progressSnapshot={{ writing, study }}
                  entries={[{ ...entry.record, source: entry.source, verification: entry.verification }]}
                  revision={revision}
                  returnTo={returnTo}
                  sourceLinks={entry.sourceHref ? { [entry.locator.itemId]: entry.sourceHref } : {}}
                />
              </WordListCard>
            ) : (
              <Card
                className={cn(expressGrammarDetailClass, "express-sentence")}
                data-study-item={entry.locator.itemId}
                key={entry.locator.itemId}
              >
                {entry.context && entry.context.length > 0 && (
                  <div className="bg-vocabulary-hover py-3 px-4 mb-2 rounded-(--radius) express-context">
                    <span className="small muted"><T>Previous source turn</T></span>
                    {entry.context.map((context) => (
                      <div key={context.locator.itemId}>
                        <p lang="zh-Hans">{text(context.record.hanzi)}</p>
                        <p className="pinyin">
                          <PinyinText>{text(context.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                        </p>
                        <p className="meaning">{context.english.text ?? t("Meaning not supplied")}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex items-start justify-between gap-3.5 express-utterance">
                  <div>
                    <p className="zh" lang="zh-Hans">
                      {text(entry.record.hanzi)}
                    </p>
                    <p className="pinyin">
                      <PinyinText>{text(entry.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                    </p>
                  </div>
                  <SoundButton id={entry.locator.itemId} hanzi={text(entry.record.hanzi) ?? ""} />
                </div>
                <p className="meaning">{entry.english.text ?? t("Meaning not supplied")}</p>
                <StudyAidBubbles
                  hanzi={text(entry.record.hanzi)}
                  pinyin={text(entry.record.pinyin)}
                  itemId={entry.locator.itemId}
                  bookId={entry.locator.bookId}
                />
                <StudyActions
                  id={entry.locator.itemId}
                  label={text(entry.record.hanzi) ?? "sentence"}
                  mark={marks[entry.locator.itemId]}
                  unavailable={study.isLoading || Boolean(study.error)}
                  allowStudied
                />
                <details className="mt-3.5 sentence-writing">
                  <summary><T>Practice writing these characters</T></summary>
                  <WritingBadge status={getWordWritingStatus(text(entry.record.hanzi) ?? "", progress)} />
                  <CharacterPracticeLinks
                    word={text(entry.record.hanzi) ?? ""}
                    sourceId={entry.locator.itemId}
                    returnTo={returnTo}
                  />
                </details>
                <div className={expressEntryFooterClass}>
                  <span className="small muted">
                    <T>Chapter</T> {entry.locator.lessonNumber}
                    {text(entry.record.speaker) ? ` · ${text(entry.record.speaker)}` : ""}
                    {entry.english.provenance === "learning_aid" ? ` · ${t("English learning aid")}` : ""}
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
                <SourceDetails
                  source={entry.source}
                  verification={entry.verification}
                  id={entry.locator.itemId}
                />
              </Card>
            ),
          )}
        </div>
      )}
    </div>
  );
}
