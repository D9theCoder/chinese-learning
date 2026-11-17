"use client";
import { Fragment, useId, type ReactNode } from "react";
import { object, text, type SourceObject } from "@/lib/corpus/content";
import type { LearningTranslations } from "@/lib/learning/translations";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { useT } from "@/lib/i18n/LanguageProvider";

/** Keys an item may carry for the card layout; anything else keeps the generic renderer. */
const SHOWN = ["number", "prompt_zh", "prompt_pinyin", "prompt_en", "prompt_a", "blank_b", "prompt_b", "lines", "turns"];
const HIDDEN = ["id", "answer", "answers", "answer_status", "blanks", "answer_orders", "scoring", "answer_provenance", "explanation_en"];

type Line = { speaker?: string; zh?: string; pinyin?: string; english?: string };

const squash = (value: string | undefined) => (value ?? "").replace(/\s+/gu, " ").trim();

/** Whether an `items` array is a list of printed prompts the card layout can show without dropping a field. */
export function isExerciseItemList(value: readonly unknown[], field?: string): value is SourceObject[] {
  if (field !== "items" || value.length === 0) return false;
  return value.every((entry) => {
    if (entry === null || typeof entry !== "object" || Array.isArray(entry)) return false;
    const item = entry as SourceObject;
    const keys = Object.keys(item).filter((key) => !HIDDEN.includes(key) && item[key] !== null && item[key] !== undefined);
    if (!keys.every((key) => SHOWN.includes(key))) return false;
    const nested = [item.lines, item.turns].filter(Array.isArray).flat();
    const LINE_KEYS = ["speaker", "prompt_zh", "prompt_pinyin", "text_zh", "text_pinyin"];
    const lineKeysKnown = nested.every(
      (raw) => raw !== null && typeof raw === "object" && Object.keys(raw as SourceObject).every((key) => LINE_KEYS.includes(key)),
    );
    if (!lineKeysKnown) return false;
    return keys.some((key) => ["prompt_zh", "prompt_a", "lines", "turns"].includes(key));
  });
}

/** The speech lines of one item, in printed order. A flat prompt that only repeats its parts is not shown twice. */
export function itemLines(item: SourceObject): Line[] {
  const structured = Array.isArray(item.lines) ? item.lines : Array.isArray(item.turns) ? item.turns : undefined;
  if (structured) {
    const lines: Line[] = structured.map((raw) => {
      const line = object(raw);
      return {
        speaker: text(line.speaker),
        zh: text(line.prompt_zh) ?? text(line.text_zh),
        pinyin: text(line.prompt_pinyin) ?? text(line.text_pinyin),
      };
    });
    // The flat prompt is dropped only when it is exactly the lines joined with " / ".
    const joined = structured
      .map((raw) => {
        const line = object(raw);
        return `${text(line.speaker) ? `${text(line.speaker)}: ` : ""}${text(line.prompt_zh) ?? text(line.text_zh) ?? ""}`;
      })
      .join(" / ");
    const whole = text(item.prompt_zh);
    if (whole && squash(whole) !== squash(joined)) lines.push({ zh: whole, pinyin: text(item.prompt_pinyin) });
    return lines;
  }
  if (item.prompt_a !== undefined || item.blank_b !== undefined) {
    const a = text(item.prompt_a);
    const b = [text(item.blank_b), text(item.prompt_b)].filter(Boolean).join(" ");
    const lines: Line[] = [];
    if (a) lines.push({ zh: a });
    if (b) lines.push({ zh: b });
    const whole = text(item.prompt_zh);
    // A joined prompt that differs from its parts carries information the parts do not.
    if (whole && squash(whole) !== squash([a, b].filter(Boolean).join(" "))) lines.push({ zh: whole });
    return lines;
  }
  const zh = text(item.prompt_zh) ?? "";
  const pinyin = text(item.prompt_pinyin);
  return [{ zh, pinyin, english: text(item.prompt_en) }];
}

/** Printed blanks (runs of underscores) become a ruled writing gap; the characters stay in the source. */
function withGaps(value: string, gapLabel: string): ReactNode {
  const parts = value.split(/(_{2,})/u);
  if (parts.length === 1) return value;
  return parts.map((part, index) =>
    /^_{2,}$/u.test(part) ? <span key={index} className="writing-gap" role="img" aria-label={gapLabel} /> : <Fragment key={index}>{part}</Fragment>,
  );
}

const pronounceable = (value: string) => /\p{Script=Han}/u.test(value) && !/[.…_]/u.test(value);

/** Exercise items as practice cards: the number in a cell, then one speech line per speaker. */
export function ExerciseItemCards({ items, translations, pronunciation }: { items: SourceObject[]; translations?: LearningTranslations; pronunciation: boolean }) {
  const t = useT();
  const base = useId();
  const gapLabel = t("Blank");
  const rows = items.map((item) => ({ item, lines: itemLines(item) }));
  const exchange = rows.some((row) => row.lines.length > 1);
  return (
    <ol className="exercise-cards" data-layout={exchange ? "exchange" : "single"}>
      {rows.map(({ item, lines }, index) => {
        const key = text(item.id) ?? `${base}:${index}`;
        const number = item.number;
        return (
          <li key={key} className="exercise-card" id={text(item.id) ? `source-${item.id}` : undefined}>
            {number !== undefined && number !== null ? (
              <span className="exercise-number exercise-card-number hanzi-cells" aria-hidden="true"><span className="hanzi-cell">{String(number)}</span></span>
            ) : null}
            <div className="exercise-card-lines">
              {number !== undefined && number !== null ? <span className="sr-only">{`${number}. `}</span> : null}
              {lines.map((line, position) => {
                const translation = !line.english && line.zh ? translations?.[line.zh] : undefined;
                return (
                  <div key={position} className="exercise-line">
                    {line.speaker ? <span className="exercise-line-speaker" lang="zh-Hans">{line.speaker}</span> : null}
                    <div className="exercise-line-text">
                      <div lang={/\p{Script=Han}/u.test(line.zh ?? "") ? "zh-Hans" : undefined} className="source-prose exercise-line-zh">
                        {withGaps(line.zh ?? "", gapLabel)}
                      </div>
                      {line.pinyin ? <div className="pinyin source-prose"><PinyinText>{line.pinyin}</PinyinText></div> : null}
                      {line.english ? <div className="meaning source-prose">{line.english}</div> : null}
                      {translation ? <LearningTranslation as="div" lang="en">{translation}</LearningTranslation> : null}
                    </div>
                    {pronunciation && line.zh && pronounceable(line.zh) ? <SoundButton id={`exercise-item:${key}:${position}`} hanzi={line.zh} /> : null}
                  </div>
                );
              })}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
