"use client";
import type { LearningTranslations } from "@/lib/learning/translations";
import { useId, type ReactNode } from "react";
import { object, text, type SourceObject } from "@/lib/corpus/content";
import { ExerciseItemCards, isExerciseItemList } from "@/components/source/ExerciseItems";
import { isEmptyField, PrintedChoices, PrintedGrid, readChoices, readGrid, readMissingMedia, readNumberedList } from "@/components/source/PrintedBlocks";
import { PhoneticContrasts } from "@/components/lessons/PhoneticContrasts";
import { PhoneticPronunciation, SourcePronunciation } from "@/components/pronunciation/Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { phoneticSample } from "@/lib/phonetics/samples";
import { cn } from "cn";
import { LearningTranslation } from "@/components/source/LearningTranslation";
import { T } from "@/components/ui/T";
import { showProvenance } from "@/lib/dev/provenance";
import { useT } from "@/lib/i18n/LanguageProvider";
import { hasToneMarks } from "@/lib/corpus/pinyin";

const tableScrollClass = "max-w-full overflow-x-auto [overscroll-behavior-x:contain] my-4.5 mx-0";

function canPronounce(value: string, field?: string) {
  return (
    /\p{Script=Han}/u.test(value) &&
    !/[.…_]/u.test(value) &&
    !(
      field?.includes("pinyin") ||
      field?.includes("translation") ||
      field === "english" ||
      field === "en" ||
      field?.endsWith("_en")
    )
  );
}

const omitted = new Set([
  "id",
  "source",
  "verification",
  "answer",
  "answer_status",
  "order_diagram_asset",
  "source_box",
  "audio",
]);
const labels: Record<string, string> = {
  track_indicator: "Printed audio track",
  zh: "Chinese",
  en: "English",
  hanzi: "Chinese",
  pinyin: "Printed pinyin",
  prompt_zh: "Prompt",
  prompt_en: "Instructions",
  explanation_zh: "Explanation",
  explanation_en: "Explanation",
  question_zh: "Question",
  question_pinyin: "Printed pinyin",
  text_zh: "Chinese",
  text_pinyin: "Printed pinyin",
  name_zh: "Name",
  name_pinyin: "Printed pinyin",
  topic_zh: "Topic",
  topic_en: "Topic",
  english: "Meaning",
};
const sentenceTypeLabels: Record<string, string> = {
  classroom_expression: "Classroom expression",
  comprehension_question: "Comprehension question",
  grammar_example: "Grammar example",
  text_dialogue: "Dialogue text",
  text_passage: "Reading passage",
};
function label(key: string) {
  return labels[key] ?? key.replaceAll("_", " ").replace(/^./, (char) => char.toUpperCase());
}
function hasEnglishSibling(record: SourceObject, key: string) {
  if (key === "hanzi") return Boolean(text(record.translation)?.trim() || text(record.english)?.trim());
  const sibling = key === "zh" ? "en" : key.endsWith("_zh") ? `${key.slice(0, -3)}_en` : undefined;
  return sibling !== undefined && Boolean(text(record[sibling])?.trim());
}
export function SourceContent({
  value,
  field,
  compact = false,
  translations,
  suppressTranslation = false,
  presentation = "learning",
  pronunciation = false,
  headingLevel = 3,
  context = "",
}: {
  value: unknown;
  field?: string;
  compact?: boolean;
  translations?: LearningTranslations;
  suppressTranslation?: boolean;
  presentation?: "learning" | "source";
  pronunciation?: boolean;
  /** Top heading level inside this content block (2 when placed directly under h1). */
  headingLevel?: 2 | 3;
  /** Human-readable section and entry context for scrollable source tables. */
  context?: string;
}): ReactNode {
  const t = useT();
  const fieldId = useId();
  const Heading = headingLevel === 2 ? "h2" : "h3";
  const nestedHeadingLevel: 2 | 3 = 3;
  if (value === null || value === undefined) return <span className="small muted"><T>Not supplied</T></span>;
  if (typeof value === "string") {
    const sample = pronunciation ? phoneticSample(field, value) : undefined;
    if (sample) return <PhoneticPronunciation printed={value} sample={sample} />;
    const translation = suppressTranslation ? undefined : translations?.[value];
    const displayValue =
      presentation === "learning" && field === "sentence_type"
        ? (sentenceTypeLabels[value] ??
          value.replaceAll("_", " ").replace(/^./, (char) => char.toUpperCase()))
        : value;
    const content = (
      <span
        lang={/\p{Script=Han}/u.test(value) ? "zh-Hans" : undefined}
        className={`source-prose ${field?.includes("pinyin") ? "pinyin" : field?.includes("translation") || field === "english" || field === "en" || field?.endsWith("_en") ? "meaning" : ""}`}
      >
        {field?.includes("pinyin") ? <PinyinText>{value}</PinyinText> : displayValue}
      </span>
    );
    return (
      <>
        {pronunciation && canPronounce(value, field) ? (
          <SourcePronunciation hanzi={value}>{content}</SourcePronunciation>
        ) : (
          content
        )}
        {translation ? (
          <LearningTranslation lang="en">
            {translation}
          </LearningTranslation>
        ) : null}
      </>
    );
  }
  if (typeof value === "number" || typeof value === "boolean")
    return <span>{typeof value === "boolean" ? (value ? "Yes" : "No") : value}</span>;
  if (Array.isArray(value)) {
    if (!value.length) return null;
    if (isExerciseItemList(value, field)) return <ExerciseItemCards items={value} pronunciation={pronunciation} translations={translations} />;
    const numbered = readNumberedList(value, field);
    if (numbered) return <ExerciseItemCards items={numbered} pronunciation={pronunciation} translations={translations} />;
    const choices = readChoices(value, field);
    if (choices) return <PrintedChoices choices={choices} soundId={pronunciation ? `choice:${fieldId}` : undefined} />;
    if (field === "contrasts" && pronunciation && value.every((group) => group !== null && typeof group === "object")) return <PhoneticContrasts groups={value} />;
    if (
      compact &&
      value.every((item) => typeof item === "string" || typeof item === "number" || typeof item === "boolean")
    )
      return (
        <ul className="source-list">
          {value.map((item, index) => (
            <li key={index}>
              <SourceContent
                context={context}
                presentation={presentation}
                pronunciation={pronunciation}
                value={item}
                field={field}
                compact
                translations={translations}
                suppressTranslation={suppressTranslation}
              />
            </li>
          ))}
        </ul>
      );
    const allObjects = value.every(
      (item) => item !== null && typeof item === "object" && !Array.isArray(item),
    );
    const keys = allObjects
      ? [...new Set(value.flatMap((item) => Object.keys(object(item))))].filter(
          (key) => !omitted.has(key) && !(presentation === "learning" && key === "exercise_type"),
        )
      : [];
    const tabular =
      allObjects &&
      keys.length > 1 &&
      keys.length <= 7 &&
      value.length > 1 &&
      value.every((item) =>
        keys.every(
          (key) =>
            object(item)[key] === null ||
            object(item)[key] === undefined ||
            typeof object(item)[key] !== "object",
        ),
      );
    if (tabular)
      return (
        <div
          className={cn(tableScrollClass, "table-scroll")}
          role="region"
          aria-label={[context, field ? t(label(field)) : t("Source table")].filter(Boolean).join(" · ")}
          tabIndex={0}
        >
          <table className="source-table">
            <caption className="sr-only">{field ? t(label(field)) : t("Source table")}</caption>
            <thead>
              <tr>
                {keys.map((key) => (
                  <th key={key} scope="col">
                    {t(label(key))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {value.map((row, index) => (
                <tr
                  key={text(object(row).id) ?? index}
                  id={text(object(row).id) ? `source-${object(row).id}` : undefined}
                >
                  {keys.map((key) => (
                    <td key={key}>
                      {object(row)[key] === null || object(row)[key] === undefined ? null : <SourceContent
                        context={context}
                        presentation={presentation}
                        pronunciation={pronunciation}
                        value={object(row)[key]}
                        field={key}
                        compact={compact}
                        translations={translations}
                        suppressTranslation={hasEnglishSibling(object(row), key)}
                      />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    return (
      <div className="source-group" data-source-field={field}>
        {value.map((item, index) => (
          <div className="source-group" key={text(object(item).id) ?? index}>
            <SourceContent
              context={[context, `${field ? t(label(field)) : t("Entry")} ${index + 1}`]
                .filter(Boolean)
                .join(" · ")}
              presentation={presentation}
              pronunciation={pronunciation}
              headingLevel={headingLevel}
              value={item}
              field={field}
              compact={compact}
              translations={translations}
              suppressTranslation={suppressTranslation}
            />
          </div>
        ))}
      </div>
    );
  }
  const grid = field === "table" ? readGrid(value) : null;
  if (grid)
    return <PrintedGrid grid={grid} label={[context, t("Source table")].filter(Boolean).join(" · ")} className={tableScrollClass} />;
  const entries = Object.entries(object(value)).filter(
    ([key, entry]) =>
      !omitted.has(key) &&
      !isEmptyField(key, entry) &&
      !(presentation === "learning" && key === "exercise_type") &&
      !(key === "track_indicator" && (field === undefined || !showProvenance)) &&
      (presentation === "source" || (entry !== null && entry !== undefined)),
  );
  // Paired bilingual titles read as one heading, not two schema labels.
  const pairKey = ["title_zh", "topic_zh"].find(
    (key) => typeof object(value)[key] === "string" && text(object(value)[key]),
  );
  const pairTitle = pairKey ? String(object(value)[pairKey]) : null;
  const pairEnglish = pairKey
    ? (text(object(value)[pairKey.replace(/_zh$/, "_en")]) ?? translations?.[pairTitle ?? ""] ?? null)
    : null;
  if (presentation === "learning" && pairTitle) {
    const skip = [pairKey, pairKey!.replace(/_zh$/, "_en")];
    const rest = entries.filter(([key]) => !skip.includes(key));
    return (
      <div className="source-fields" id={text(object(value).id) ? `source-${object(value).id}` : undefined}>
        <div className="source-field" data-source-field={pairKey}>
          {pronunciation && canPronounce(pairTitle) ? (
            <div className="flex items-center gap-2 min-w-0 pronunciation-heading">
              <Heading lang="zh-Hans">{pairTitle}</Heading>
              <SourcePronunciation hanzi={pairTitle} />
            </div>
          ) : (
            <Heading lang="zh-Hans">{pairTitle}</Heading>
          )}
          {pairEnglish ? (
            <p
              className={
                hasToneMarks(pairEnglish) ? "pinyin" : "meaning"
              }
            >
              <PinyinText>{pairEnglish}</PinyinText>
            </p>
          ) : null}
        </div>
        {rest.map(([key, entry]) => (
          <div
            key={key}
            className={typeof entry === "object" ? "source-field source-field-group" : "source-field"}
            data-source-field={key}
          >
            {typeof entry === "object" ? (
              <>
                <h3>{t(label(key))}</h3>
                <SourceContent
                  context={[context, pairTitle].filter(Boolean).join(" · ")}
                  presentation={presentation}
                  pronunciation={pronunciation}
                  headingLevel={nestedHeadingLevel}
                  value={entry}
                  field={key}
                  compact={compact}
                  translations={translations}
                  suppressTranslation={hasEnglishSibling(object(value), key)}
                />
              </>
            ) : (
              <>
                <span className="source-label">{t(label(key))}</span>
                <SourceContent
                  context={[context, pairTitle].filter(Boolean).join(" · ")}
                  presentation={presentation}
                  pronunciation={pronunciation}
                  headingLevel={nestedHeadingLevel}
                  value={entry}
                  field={key}
                  compact={compact}
                  translations={translations}
                  suppressTranslation={hasEnglishSibling(object(value), key)}
                />
              </>
            )}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="source-fields" id={text(object(value).id) ? `source-${object(value).id}` : undefined}>
      {entries.map(([key, entry]) => (
        <div
          key={key}
          className={typeof entry === "object" ? "source-field source-field-group" : "source-field"}
          data-source-field={key}
        >
          {readMissingMedia(entry, key) ? (
            <p className="small muted m-0">{readMissingMedia(entry, key)}</p>
          ) : typeof entry === "object" ? (
            <>
              <Heading>{t(label(key))}</Heading>
              <SourceContent
                context={context}
                presentation={presentation}
                pronunciation={pronunciation}
                headingLevel={nestedHeadingLevel}
                value={entry}
                field={key}
                compact={compact}
                translations={translations}
                suppressTranslation={hasEnglishSibling(object(value), key)}
              />
            </>
          ) : (
            <>
              <span className="source-label">{t(label(key))}</span>
              <SourceContent
                context={context}
                presentation={presentation}
                pronunciation={pronunciation}
                headingLevel={nestedHeadingLevel}
                value={entry}
                field={key}
                compact={compact}
                translations={translations}
                suppressTranslation={hasEnglishSibling(object(value), key)}
              />
            </>
          )}
        </div>
      ))}
    </div>
  );
}
