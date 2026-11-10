"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { SourceContent } from "@/components/source/SourceContent";
import { SourceDetails } from "@/components/source/SourceDetails";
import { PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { StudyActions } from "@/components/progress/StudyProgress";
import { studyState } from "@/components/ui/study-state";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { object, text } from "@/lib/corpus/content";
import { hasToneMarks } from "@/lib/corpus/pinyin";
import type { LearningEntry } from "@/lib/express/types";
import { cn } from "cn";
import { Failure, expressEntryFooterClass, expressGrammarDetailClass } from "./express-shared";

const expressGrammarExampleClass = "py-5 px-0 border-b border-b-vocabulary-border last:border-b-0";

export function isPrintedPinyin(value: string | undefined) {
  return value !== undefined && hasToneMarks(value);
}

export function GrammarDetail({ entry }: { entry: LearningEntry }) {
  const t = useT();
  const study = useStudyMarks([entry.locator.itemId]);
  const { marks } = study;
  const examples = entry.record.examples;
  const exampleRows =
    Array.isArray(examples) && examples.every((example) => text(object(example).hanzi))
      ? examples.map(object)
      : null;
  const speakable = (value: string) => /\p{Script=Han}/u.test(value) && !/[.…]/u.test(value);
  return (
    <Card className={cn(expressGrammarDetailClass, "express-grammar-detail")}>
      {study.error && <Failure message={study.error} retry={study.retry} />}
      {marks[entry.locator.itemId]?.studied ? (
        <Badge variant="secondary" className={cn(studyState(), "study-state")} data-state="perfect">
          <T>Studied</T>
        </Badge>
      ) : null}
      <SourceContent
        context={text(entry.record.topic_zh) ?? t("Grammar point")}
        value={Object.fromEntries(
          Object.entries(entry.record).filter(
            ([key]) => !["id", "topic_zh", "topic_en", "examples"].includes(key),
          ),
        )}
        translations={entry.aids}
      />
      {!entry.english.text && <p className="meaning muted"><T>English explanation not supplied.</T></p>}
      {examples !== undefined && examples !== null && (
        <section className="express-grammar-examples">
          <h2><T>Source examples</T></h2>
          {exampleRows?.some((example) => speakable(String(example.hanzi))) && <PronunciationNotice />}
          {exampleRows ? (
            exampleRows.map((example, index) => (
              <div
                className={cn(expressGrammarExampleClass, "express-grammar-example")}
                key={text(example.id) ?? index}
              >
                <div className="flex items-start justify-between gap-3.5 express-utterance">
                  <p className="zh" lang="zh-Hans">
                    {text(example.hanzi)}
                  </p>
                  {speakable(String(example.hanzi)) && (
                    <SoundButton
                      id={`grammar-example:${entry.locator.itemId}:${index}`}
                      hanzi={String(example.hanzi)}
                    />
                  )}
                </div>
                <p className="pinyin">
                  <PinyinText>{text(example.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                </p>
                <p className="meaning">
                  {text(example.translation) ??
                    text(example.english) ??
                    entry.aids[String(example.hanzi)] ??
                    t("Meaning not supplied")}
                </p>
                <SourceContent
                  context={`${text(entry.record.topic_zh) ?? t("Grammar point")} · Example ${index + 1}`}
                  value={Object.fromEntries(
                    Object.entries(example).filter(
                      ([key]) => !["id", "hanzi", "pinyin", "translation", "english"].includes(key),
                    ),
                  )}
                  translations={entry.aids}
                />
              </div>
            ))
          ) : (
            <SourceContent
              context={text(entry.record.topic_zh) ?? t("Grammar point")}
              value={examples}
              field="examples"
              translations={entry.aids}
            />
          )}
        </section>
      )}
      <div className={expressEntryFooterClass}>
        <span className="small muted"><T params={{ number: entry.locator.lessonNumber }}>{"Chapter {number} · App-classified grammar"}</T></span>
        {entry.sourceHref && (
          <Button asChild variant="link">
            <Link href={entry.sourceHref}>
              <T>Original source</T>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      <StudyActions
        id={entry.locator.itemId}
        label={text(entry.record.topic_zh) ?? "grammar point"}
        mark={marks[entry.locator.itemId]}
        unavailable={study.isLoading || Boolean(study.error)}
        allowStudied
      />
      <SourceDetails source={entry.source} verification={entry.verification} id={entry.locator.itemId} />
    </Card>
  );
}
