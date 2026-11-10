"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { characters, text } from "@/lib/corpus/content";
import type { LearningEntry } from "@/lib/express/types";
import { cn } from "cn";
import { expressEntryFooterClass, expressGrammarDetailClass } from "./express-shared";

/** Curated topic material: words as list rows, sentences as readable cards. */
export function TopicEntries({
  entries,
  revision,
  returnTo,
}: {
  entries: LearningEntry[];
  revision: string;
  returnTo: string;
}) {
  const t = useT();
  const study = useStudyMarks(entries.map((entry) => entry.locator.itemId));
  const { marks } = study;
  const writing = useWritingProgress(entries.flatMap((entry) => characters(text(entry.record.hanzi) ?? "")));
  const { progress } = writing;
  // Keep reviewed interleaving/order, including vocabulary in mixed collections.
  return (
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
                    <T>Original source</T>
                    <ChevronRight size={16} aria-hidden="true" />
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
  );
}
