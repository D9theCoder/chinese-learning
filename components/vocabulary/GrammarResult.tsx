"use client";
import Link from "next/link";
import { Fragment } from "react";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { lessonSourceHref } from "@/lib/corpus/ids";
import { grammarDetailHref } from "@/lib/express/grammar-href";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { lessonLabel } from "@/lib/lessons/books";

/** Marks each case-insensitive occurrence of the search term in accent. */
export function Highlight({ children, term }: { children: string; term: string }) {
  const needle = term.trim().toLocaleLowerCase();
  if (!needle) return <>{children}</>;
  const parts: { value: string; hit: boolean }[] = [];
  const haystack = children.toLocaleLowerCase();
  let from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    if (at > from) parts.push({ value: children.slice(from, at), hit: false });
    parts.push({ value: children.slice(at, at + needle.length), hit: true });
    from = at + needle.length;
  }
  if (from < children.length) parts.push({ value: children.slice(from), hit: false });
  return (
    <>
      {parts.map((part, index) =>
        part.hit ? (
          <mark key={index} className="search-hit">
            {part.value}
          </mark>
        ) : (
          <Fragment key={index}>{part.value}</Fragment>
        ),
      )}
    </>
  );
}

/** "HSK 1 · Lesson 8 · 今天几号" with a quiet link into the lesson. */
function ResultMeta({ entry }: { entry: SourceObject }) {
  const t = useT();
  const title = text(entry.lesson_title);
  return (
    <div className="search-result-meta">
      <span>
        {lessonLabel(t, String(entry.id))}
        {title ? (
          <>
            {" · "}
            <span lang="zh-Hans">{title}</span>
          </>
        ) : null}
      </span>
      <Button asChild variant="secondary">
        <Link prefetch={false} href={lessonSourceHref(String(entry.id))} data-icon-host="">
          <Icon name="book" size={18} />
          <T>See in lesson</T>
        </Link>
      </Button>
    </div>
  );
}

/**
 * A grammar point in search: the pattern, its English gloss, the explanation
 * clamped to two lines and the first example. The card opens the Express Learn
 * grammar detail when the point is curated there, otherwise the lesson.
 */
export function GrammarResult({ entry, term }: { entry: SourceObject; term: string }) {
  const pattern = text(entry.topic_zh);
  const gloss = text(entry.topic_en);
  const explanation = text(entry.explanation_en);
  const example = records(entry.examples)[0];
  const exampleHanzi = text(example?.hanzi) ?? text(example?.zh);
  const href = grammarDetailHref(String(entry.id)) ?? lessonSourceHref(String(entry.id));
  return (
    <article className="search-result" data-result="grammar">
      <Link prefetch={false} href={href} className="search-result-main">
        <h3 className="search-result-title" lang={pattern ? "zh-Hans" : undefined}>
          <Highlight term={term}>{pattern ?? gloss ?? String(entry.id)}</Highlight>
        </h3>
        {pattern && gloss ? (
          <p className="search-result-gloss">
            <Highlight term={term}>{gloss}</Highlight>
          </p>
        ) : null}
        {explanation ? <p className="search-result-explanation">{explanation}</p> : null}
        {exampleHanzi ? (
          <p className="search-result-example">
            <span lang="zh-Hans" className="search-result-hanzi">
              {exampleHanzi}
            </span>
            {text(example?.pinyin) ? (
              <span className="pinyin">
                <PinyinText>{String(example?.pinyin)}</PinyinText>
              </span>
            ) : null}
          </p>
        ) : null}
      </Link>
      <ResultMeta entry={entry} />
    </article>
  );
}

/** A printed sentence in search: Hanzi, printed pinyin, the learning translation and its sound. */
export function SentenceResult({ entry, term, pronunciation }: { entry: SourceObject; term: string; pronunciation: boolean }) {
  const hanzi = text(entry.hanzi);
  const translation = text(entry.translation) ?? text(entry.learning_translation) ?? text(object(entry.definitions).en);
  return (
    <article className="search-result" data-result="sentence">
      <div className="search-result-sentence">
        <div className="min-w-0 flex-1">
          {hanzi ? (
            <p className="search-result-title search-result-hanzi" lang="zh-Hans">
              <Highlight term={term}>{hanzi}</Highlight>
            </p>
          ) : null}
          {text(entry.pinyin) ? (
            <p className="m-0 pinyin">
              <PinyinText>{String(entry.pinyin)}</PinyinText>
            </p>
          ) : null}
          {translation ? (
            <LearningTranslation as="p" className="m-0 mt-0.5">
              <Highlight term={term}>{translation}</Highlight>
            </LearningTranslation>
          ) : null}
        </div>
        {pronunciation && hanzi ? <SoundButton id={`search-sentence:${String(entry.id)}`} hanzi={hanzi} /> : null}
      </div>
      <ResultMeta entry={entry} />
    </article>
  );
}
