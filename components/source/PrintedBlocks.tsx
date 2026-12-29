"use client";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { withGaps } from "./writing-gaps";

const han = (value: string) => (/\p{Script=Han}/u.test(value) ? "zh-Hans" : undefined);

type Choice = { label: string; text: string; pinyin: string | undefined };

/** The lettered choices of a question or a word bank, or null when the list holds anything else. */
export function readChoices(value: unknown, field?: string): Choice[] | null {
  if (field !== "options" && field !== "word_bank") return null;
  if (!Array.isArray(value) || value.length === 0) return null;
  const choices = value.map((entry) => {
    const record = object(entry);
    const label = text(record.label);
    const words = text(record.text) ?? text(record.hanzi);
    const known = Object.keys(record).every((key) => ["label", "text", "hanzi", "pinyin"].includes(key));
    return label && words && known ? { label, text: words, pinyin: text(record.pinyin) } : null;
  });
  return choices.every((choice): choice is Choice => choice !== null) ? choices : null;
}

export function PrintedChoices({ choices, soundId }: { choices: Choice[]; soundId?: string }) {
  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
      {choices.map((choice) => (
        <li key={choice.label} className="flex min-w-0 items-center gap-2">
          <span className="text-(length:--type-label) font-semibold text-muted-foreground">{choice.label}</span>
          <span className="min-w-0">
            <span lang={han(choice.text)} className="source-prose">{choice.text}</span>
            {choice.pinyin ? <span className="pinyin block"><PinyinText>{choice.pinyin}</PinyinText></span> : null}
          </span>
          {soundId && han(choice.text) ? <SoundButton id={`${soundId}:${choice.label}`} hanzi={choice.text} /> : null}
        </li>
      ))}
    </ul>
  );
}

type Grid = { columns: (string | null)[]; rows: (string | null)[][] };

/** A table printed as column heads and rows of cells; null cells are blank in the book. */
export function readGrid(value: unknown): Grid | null {
  const { columns, rows, ...rest } = object(value);
  const isCells = (cells: unknown): cells is (string | null)[] =>
    Array.isArray(cells) && cells.every((cell) => cell === null || typeof cell === "string");
  if (Object.keys(rest).length || !isCells(columns) || !Array.isArray(rows) || !rows.every(isCells)) return null;
  return { columns, rows };
}

export function PrintedGrid({ grid, label, className }: { grid: Grid; label: string; className?: string }) {
  const t = useT();
  const cell = (value: string | null) =>
    value === null ? null : (
      <span lang={han(value)} className="source-prose">{withGaps(value, t("Blank"))}</span>
    );
  return (
    <div className={cn("table-scroll", className)} role="region" aria-label={label} tabIndex={0}>
      <table className="source-table">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            {grid.columns.map((column, index) =>
              column === null ? <td key={index} /> : <th key={index} scope="col">{cell(column)}</th>,
            )}
          </tr>
        </thead>
        <tbody>
          {grid.rows.map((row, index) => (
            <tr key={index}>
              {row.map((value, position) => <td key={position}>{cell(value)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Pictures and videos the book prints but the app does not carry: only their note is worth reading. */
export function readMissingMedia(value: unknown, field?: string): string | null {
  if (field !== "visual" && field !== "video") return null;
  const media = object(value);
  return media.available === false ? (text(media.note) ?? null) : null;
}

/** Numbered questions, objectives and prompts, in the shape the item cards read. */
export function readNumberedList(value: unknown, field?: string): SourceObject[] | null {
  if (!Array.isArray(value) || value.length === 0 || records(value).length !== value.length) return null;
  const items = records(value);
  if (field === "comprehension_questions") {
    // Books that print pinyin under their questions keep the table with its pinyin column.
    if (!items.every((item) => text(item.question_zh) && item.question_pinyin === null)) return null;
    return items.map((item) => ({ id: item.id, number: item.number, prompt_zh: item.question_zh, options: item.options }));
  }
  if (field !== "objectives" && field !== "items") return null;
  const known = items.every(
    (item) => typeof item.number === "number" && text(item.zh) && Object.keys(item).every((key) => ["number", "zh", "en"].includes(key)),
  );
  return known ? items.map((item) => ({ number: item.number, prompt_zh: item.zh, prompt_en: item.en })) : null;
}

/** Fields the new books leave empty: they say nothing a learner can use. */
export function isEmptyField(key: string, value: unknown): boolean {
  if (Array.isArray(value)) return value.length === 0;
  return value === null && (key === "table" || key === "question_pinyin");
}
