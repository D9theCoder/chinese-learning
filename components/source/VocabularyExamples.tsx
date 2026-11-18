"use client";
import { useEffect, useState } from "react";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { corpusUrl } from "@/lib/corpus/urls";
import { cachedSource } from "@/lib/storage/source-cache";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { T } from "@/components/ui/T";

const exampleLimit = 2;

/**
 * Picks up to two corpus sentences containing the word: the word's own lesson
 * first, then other lessons, shortest first within each group. Nothing is
 * written or generated; a sentence shows only the fields the corpus has.
 */
export function pickExamples(sentences: readonly SourceObject[], hanzi: string, lessonNumber: number | undefined) {
  const seen = new Set<string>();
  return sentences
    .filter((sentence) => {
      const line = text(sentence.hanzi);
      if (!line || !line.includes(hanzi) || line === hanzi || seen.has(line)) return false;
      seen.add(line);
      return true;
    })
    .map((sentence, position) => ({ sentence, position }))
    .sort((a, b) => {
      const own = (entry: SourceObject) => (lessonNumber !== undefined && Number(entry.lesson_number) === lessonNumber ? 0 : 1);
      return (
        own(a.sentence) - own(b.sentence) ||
        String(a.sentence.hanzi).length - String(b.sentence.hanzi).length ||
        a.position - b.position
      );
    })
    .slice(0, exampleLimit)
    .map(({ sentence }) => sentence);
}

/** Example sentences for the vocabulary sheet, read from the corpus search index. */
export function VocabularyExamples({
  hanzi,
  lessonNumber,
  pronunciation,
  hidden = false,
  tight = false,
  limit = exampleLimit,
  onCount,
}: {
  hanzi: string;
  lessonNumber: number | undefined;
  pronunciation: boolean;
  /** Keep loading and report the count, but draw nothing (the short-phone sheet pages examples). */
  hidden?: boolean;
  /** Less space above the heading (the short-phone examples page). */
  tight?: boolean;
  /** At most this many examples are drawn (the count reported is unaffected). */
  limit?: number;
  onCount?: (count: number) => void;
}) {
  const [loaded, setLoaded] = useState<{ key: string; examples: SourceObject[] } | null>(null);
  const key = `${hanzi}:${lessonNumber ?? ""}`;
  useEffect(() => {
    if (!hanzi) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ kind: "sentences", language: "hanzi", match: "contains", q: hanzi, limit: "50" });
    cachedSource(corpusUrl.search(query))
      .then(async (response) => {
        if (!response.ok) throw new Error("Search is unavailable");
        const value = object(await response.json());
        if (!controller.signal.aborted) setLoaded({ key, examples: pickExamples(records(value.data), hanzi, lessonNumber) });
      })
      .catch(() => {
        // Examples are optional: offline or unavailable search shows none.
        if (!controller.signal.aborted) setLoaded({ key, examples: [] });
      });
    return () => controller.abort();
  }, [hanzi, lessonNumber, key]);
  const examples = loaded?.key === key ? loaded.examples : [];
  const count = loaded?.key === key ? examples.length : null;
  useEffect(() => {
    if (count !== null) onCount?.(count);
  }, [count, onCount]);
  if (hidden || !examples.length) return null;
  return (
    <section className={tight ? "vocab-examples mt-2" : "vocab-examples mt-5"} aria-labelledby="vocab-examples-heading">
      <h3 id="vocab-examples-heading" className="mt-0 mb-2">
        <T>Examples</T>
      </h3>
      <ul className="m-0 p-0 list-none grid gap-3">
        {examples.slice(0, limit).map((sentence) => {
          const line = String(sentence.hanzi);
          const pinyin = text(sentence.pinyin);
          const translation = text(sentence.learning_translation);
          return (
            <li key={String(sentence.id)} className="vocab-example flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="m-0 vocab-example-hanzi" lang="zh-Hans">
                  {line}
                </p>
                {pinyin ? (
                  <p className="m-0 pinyin text-(length:--type-label)">
                    <PinyinText>{pinyin}</PinyinText>
                  </p>
                ) : null}
                {translation ? <LearningTranslation className="mt-0.5">{translation}</LearningTranslation> : null}
              </div>
              {pronunciation ? <SoundButton id={`vocab-example:${String(sentence.id)}`} hanzi={line} /> : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
