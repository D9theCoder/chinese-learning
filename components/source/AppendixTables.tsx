"use client";
import Link from "next/link";
import { Fragment } from "react";
import { lessonIdFor, lessonPath } from "@/lib/corpus/ids";
import { records, text, type SourceObject } from "@/lib/corpus/content";
import { useT } from "@/lib/i18n/LanguageProvider";
import { PinyinText } from "@/components/ui/pinyin-text";

const lessonNumbers = (entry: SourceObject) =>
  Array.isArray(entry.lessons) ? entry.lessons.filter((value): value is number => typeof value === "number") : [];

/** A book's alphabetical word list: each entry names the lessons that teach it. */
export function isWordList(value: unknown): value is SourceObject[] {
  const entries = records(value);
  return entries.length > 0 && entries.every((entry) => text(entry.letter) && text(entry.hanzi) && lessonNumbers(entry).length > 0);
}

export function AppendixWordList({ entries, bookId, label }: { entries: SourceObject[]; bookId: string; label: string }) {
  const t = useT();
  return (
    <div className="table-scroll my-4.5 max-w-full overflow-x-auto [overscroll-behavior-x:contain]" role="region" aria-label={label} tabIndex={0}>
      <table className="source-table">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            <th scope="col">{t("Chinese")}</th>
            <th scope="col">{t("Printed pinyin")}</th>
            <th scope="col">{t("Lessons")}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry, index) => (
            <Fragment key={index}>
              {entry.letter !== entries[index - 1]?.letter ? (
                <tr>
                  <th scope="rowgroup" colSpan={3}>{text(entry.letter)}</th>
                </tr>
              ) : null}
              <tr>
                <td lang="zh-Hans">
                  <span className="source-prose">{entry.beyond_syllabus === true ? "★" : ""}{text(entry.hanzi)}</span>
                </td>
                <td>{text(entry.pinyin) ? <span className="pinyin"><PinyinText>{text(entry.pinyin)}</PinyinText></span> : null}</td>
                <td className="tabular-nums">
                  {lessonNumbers(entry).map((number, position) => (
                    <Fragment key={number}>
                      {position ? ", " : null}
                      <Link href={lessonPath(lessonIdFor(number, bookId))} aria-label={t("Lesson {number}", { number })}>{number}</Link>
                    </Fragment>
                  ))}
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A book's translations of its lesson texts, line by line. */
export function isTextTranslations(value: unknown): value is SourceObject[] {
  const lessons = records(value);
  return lessons.length > 0 && lessons.every((lesson) => text(lesson.lesson_id) && records(lesson.texts).length > 0);
}

export function AppendixTranslations({ lessons }: { lessons: SourceObject[] }) {
  const t = useT();
  return lessons.map((lesson) => (
    <section key={String(lesson.lesson_id)} className="mb-8 last:mb-0">
      <h2 className="mt-0 mb-1">
        <span lang="zh-Hans">{text(lesson.title_zh)}</span>
      </h2>
      <p className="m-0 text-(length:--type-label) text-muted-foreground">
        {t("Lesson {number}", { number: Number(lesson.lesson_number) })}
      </p>
      {records(lesson.texts).map((entry) => (
        <div key={String(entry.section_id)} className="mt-4">
          <h3 className="mt-0 mb-2">
            <Link href={`${lessonPath(String(entry.section_id))}?view=source#${String(entry.section_id)}`}>{t("Text {number}", { number: Number(entry.text_number) })}</Link>
          </h3>
          {records(entry.lines).map((line) => (
            <p key={String(line.line_id)} className="mt-0 mb-2">
              {text(line.speaker) ? <span lang="zh-Hans" className="mr-2 font-semibold">{text(line.speaker)}</span> : null}
              {text(line.translation)}
            </p>
          ))}
        </div>
      ))}
    </section>
  ));
}
