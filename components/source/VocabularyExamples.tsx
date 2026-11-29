"use client";
import { useEffect, useLayoutEffect, useState } from "react";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { corpusUrl } from "@/lib/corpus/urls";
import { cachedSource, onSourceCacheCleared } from "@/lib/storage/source-cache";
import { readLanguage } from "@/lib/i18n";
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

/**
 * Examples already picked in this tab, so a prefetched or reopened word draws
 * them with the sheet's first frame instead of growing a moment later.
 */
const picked = new Map<string, SourceObject[]>();
let clearings = 0;
// Losing access to the private source drops these with the stored responses.
onSourceCacheCleared(() => {
  clearings++;
  picked.clear();
});

const exampleKey = (hanzi: string, lessonNumber: number | undefined) => `${readLanguage()}|${hanzi}:${lessonNumber ?? ""}`;

async function loadExamples(hanzi: string, lessonNumber: number | undefined, key: string) {
  const startedAt = clearings;
  const query = new URLSearchParams({ kind: "sentences", language: "hanzi", match: "contains", q: hanzi, limit: "50" });
  const response = await cachedSource(corpusUrl.search(query));
  if (!response.ok) throw new Error("Search is unavailable");
  const value = object(await response.json());
  const examples = pickExamples(records(value.data), hanzi, lessonNumber);
  const previous = picked.get(key);
  // The same array when nothing changed, so a revalidation redraws nothing.
  if (previous && JSON.stringify(previous) === JSON.stringify(examples)) return previous;
  // A lookup that was already in flight when the cache was cleared is not kept.
  if (startedAt === clearings) picked.set(key, examples);
  return examples;
}

/** Starts the lookup as a word is pressed, ahead of the click that opens its sheet. */
export function prefetchExamples(hanzi: string | undefined, lessonNumber: number | undefined) {
  if (!hanzi) return;
  const key = exampleKey(hanzi, lessonNumber);
  if (!picked.has(key)) void loadExamples(hanzi, lessonNumber, key).catch(() => {});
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
  const key = exampleKey(hanzi, lessonNumber);
  useEffect(() => {
    if (!hanzi) return;
    let current = true;
    loadExamples(hanzi, lessonNumber, key)
      .then((examples) => {
        if (current) setLoaded({ key, examples });
      })
      .catch(() => {
        // Examples are optional: offline or unavailable search shows none, and
        // keeps whatever this tab already drew for the word.
        if (current) setLoaded({ key, examples: picked.get(key) ?? [] });
      });
    return () => {
      current = false;
    };
  }, [hanzi, lessonNumber, key]);
  const known = loaded?.key === key ? loaded.examples : picked.get(key);
  const examples = known ?? [];
  const count = known ? known.length : null;
  // Reported before paint: the sheet measures itself with these examples in
  // place and pages them away, if it must, before they are ever seen.
  useLayoutEffect(() => {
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
