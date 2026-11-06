"use client";

import { useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import { cn } from "@/lib/utils";
import type { ExerciseDefinition, ExerciseItem } from "@/lib/exercises/types";
import {
  scoreExercise,
  tableResponseKey,
  type ExerciseItemResult,
  type ExerciseResponseMap,
  type ExerciseScore,
} from "@/lib/exercises/scoring";
import {
  draftAttempt,
  hasResponse as anyResponse,
  readSavedScore,
  savedResponses,
  scoredAttempt,
} from "@/lib/exercises/attempts";
import { useDraftSaver, useExerciseAttempt, type ExerciseAttemptSession } from "./use-exercise-attempt";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

/** Radix rejects empty item values; the blank answer stays empty in storage. */
const UNSELECTED_OPTION = "__unselected__";

function ItemPrompt({ item }: { item: ExerciseItem }) {
  return (
    <span className="block m-0">
      {item.promptZh && item.number !== undefined ? `${item.number}. ` : null}
      {item.promptZh ?? `Item ${item.number ?? ""}`}
      {item.promptPinyin ? (
        <>
          {" "}
          <PinyinText>{item.promptPinyin}</PinyinText>
        </>
      ) : null}
      {item.promptEn ? (
        <span className="block mt-0.5 text-(length:--type-label) font-normal text-muted-foreground">
          {item.promptEn}
        </span>
      ) : null}
    </span>
  );
}

function ResultNote({
  result,
  accepted,
  explanation,
}: {
  result: ExerciseItemResult | undefined;
  accepted: string;
  explanation?: string;
}) {
  if (!result) return null;
  return (
    <span
      className={cn(
        "exercise-feedback block mt-1.5 text-(length:--type-label) leading-normal",
        result.correct ? "correct text-success-text" : "wrong text-error-text",
      )}
    >
      {result.correct ? "Correct." : `Not yet. Accepted: ${accepted}.`}
      {explanation ? ` ${explanation}` : ""}
    </span>
  );
}

function SingleItem({
  item,
  fieldId,
  value,
  options,
  result,
  onChange,
}: {
  item: ExerciseItem;
  fieldId: string;
  value: string;
  options: string[];
  result: ExerciseItemResult | undefined;
  onChange: (value: string) => void;
}) {
  const t = useT();
  return (
    <Field
      label={<ItemPrompt item={item} />}
      htmlFor={fieldId}
      helpId={`${fieldId}-feedback`}
      help={
        result ? (
          <span id={`${fieldId}-feedback`}>
            <ResultNote
              result={result}
              accepted={item.answers.join(" / ")}
              explanation={item.explanationEn}
            />
          </span>
        ) : undefined
      }
    >
      {options.length ? (
        <Select
          value={value || UNSELECTED_OPTION}
          onValueChange={(next) => onChange(next === UNSELECTED_OPTION ? "" : next)}
        >
          <SelectTrigger id={fieldId} aria-describedby={result ? `${fieldId}-feedback` : undefined}>
            <SelectValue placeholder={t("Choose…")} />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={UNSELECTED_OPTION}><T>Choose…</T></SelectItem>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
            {value && !options.includes(value) ? <SelectItem value={value}>{value}</SelectItem> : null}
          </SelectContent>
        </Select>
      ) : (
        <Input
          id={fieldId}
          value={value}
          maxLength={10000}
          aria-describedby={result ? `${fieldId}-feedback` : undefined}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function BlankItem({
  item,
  values,
  result,
  onChange,
}: {
  item: ExerciseItem;
  values: string[];
  result: ExerciseItemResult | undefined;
  onChange: (values: string[]) => void;
}) {
  return (
    <fieldset className="m-0 mb-5 p-0 border-0 min-w-0">
      <legend className="p-0 mb-2 text-(length:--type-label) font-semibold">
        <ItemPrompt item={item} />
      </legend>
      {item.blanks.map((accepted, index) => {
        const fieldId = `${item.id}-blank-${index + 1}`;
        return (
          <Field
            key={fieldId}
            label={`Blank ${index + 1}`}
            htmlFor={fieldId}
            helpId={`${fieldId}-feedback`}
            help={
              result && !result.correct ? (
                <span
                  id={`${fieldId}-feedback`}
                  className="exercise-feedback wrong block mt-1.5 text-(length:--type-label) leading-normal text-error-text"
                >
                  {`Accepted: ${accepted.join(" / ")}.`}
                </span>
              ) : undefined
            }
          >
            <Input
              id={fieldId}
              value={values[index] ?? ""}
              maxLength={10000}
              aria-describedby={result && !result.correct ? `${fieldId}-feedback` : undefined}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                const next = item.blanks.map((_, blank) => values[blank] ?? "");
                next[index] = event.target.value;
                onChange(next);
              }}
            />
          </Field>
        );
      })}
      {result ? (
        <p className="exercise-feedback block mt-1.5 text-(length:--type-label) leading-normal">
          <T params={{ earned: result.earned, max: result.max }}>{"{earned} of {max} blanks correct."}</T>
        </p>
      ) : null}
    </fieldset>
  );
}

function OrderingItem({
  item,
  order,
  result,
  onChange,
}: {
  item: ExerciseItem;
  order: string[];
  result: ExerciseItemResult | undefined;
  onChange: (order: string[]) => void;
}) {
  const t = useT();
  const toggle = (index: number) => {
    const key = String(index);
    onChange(order.includes(key) ? order.filter((entry) => entry !== key) : [...order, key]);
  };
  return (
    <fieldset className="m-0 mb-5 p-0 border-0 min-w-0">
      <legend className="p-0 mb-2 text-(length:--type-label) font-semibold">
        <ItemPrompt item={item} />
      </legend>
      <div className="flex flex-wrap gap-2 my-2.5" role="group" aria-label={t("Word tiles")}>
        {item.tokens.map((token, index) => (
          <Button
            key={`${token}-${index}`}
            type="button"
            variant="outline"
            className="h-auto min-h-11 px-3 whitespace-normal"
            aria-pressed={order.includes(String(index))}
            onClick={() => toggle(index)}
          >
            {token}
          </Button>
        ))}
      </div>
      <div
        className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 min-h-11 mb-2.5 px-3 py-2.5 border border-dashed border-control-border rounded-[7px]"
        aria-label={t("Chosen order")}
      >
        {order.length ? (
          order.map((entry, position) => (
            <span key={entry} className="text-(length:--type-body)">
              {position + 1}. {item.tokens[Number(entry)]}
            </span>
          ))
        ) : (
          <span className="text-(length:--type-label) text-muted-foreground">
            <T>Choose the tiles in sentence order.</T>
          </span>
        )}
      </div>
      {result ? (
        <ResultNote
          result={result}
          accepted={item.answerOrders.map((tokens) => tokens.join(" ")).join(" / ")}
          explanation={item.explanationEn}
        />
      ) : null}
    </fieldset>
  );
}

export function ScoredExercise({
  definition,
  revision,
}: {
  definition: ExerciseDefinition;
  revision: string;
}) {
  const session = useExerciseAttempt(definition.id);
  if (session.status === "loading")
    return <p className="text-(length:--type-label) text-muted-foreground"><T>Loading saved responses…</T></p>;
  return (
    <>
      {session.status === "failed" ? (
        <Alert variant="error"><T>Saved responses could not be read. Check browser storage.</T></Alert>
      ) : null}
      <ScoredForm
        key={session.latest?.id ?? "new"}
        definition={definition}
        revision={revision}
        session={session}
      />
    </>
  );
}

function ScoredForm({
  definition,
  revision,
  session,
}: {
  definition: ExerciseDefinition;
  revision: string;
  session: ExerciseAttemptSession;
}) {
  const t = useT();
  const { identity, startDraft, markSubmitted } = session;
  const initialResponses = useMemo(() => savedResponses(session.latest), [session.latest]);
  const [responses, setResponses] = useState<ExerciseResponseMap>(initialResponses);
  const savedScore = useMemo(() => readSavedScore(session.latest, revision), [session.latest, revision]);
  const [score, setScore] = useState<ExerciseScore | null>(() => savedScore?.score ?? null);
  const [staleScore, setStaleScore] = useState(() => savedScore?.stale ?? false);
  const [notice, setNotice] = useState<{ text: string; failed: boolean } | null>(null);
  const responsesRef = useRef<ExerciseResponseMap>(initialResponses);
  const mode = definition.scoring?.mode;
  const submitted = identity.current.submitted;

  async function persistDraft() {
    if (identity.current.submitted) return;
    try {
      await db.exerciseAttempts.put(draftAttempt(definition.id, identity.current, responsesRef.current));
      // A saved draft retires an earlier save error but keeps any other notice.
      setNotice((current) => (current?.failed ? null : current));
    } catch {
      setNotice({ text: t("Your response could not be saved. Keep a copy and check browser storage."), failed: true });
    }
  }
  const draft = useDraftSaver(() => void persistDraft());

  function update(itemId: string, value: string | string[]) {
    if (identity.current.submitted) startDraft();
    const next = { ...responsesRef.current, [itemId]: value };
    responsesRef.current = next;
    setResponses(next);
    setScore(null);
    setStaleScore(false);
    setNotice(null);
    draft.schedule();
  }

  async function submit() {
    if (!score) return;
    draft.cancel();
    try {
      await db.exerciseAttempts.put(
        scoredAttempt(definition.id, identity.current, responsesRef.current, score, revision),
      );
      markSubmitted();
      setNotice({ text: `Attempt saved: ${score.earnedPoints} of ${score.maxPoints} points.`, failed: false });
    } catch {
      setNotice({ text: t("Your attempt could not be saved. Keep a copy and check browser storage."), failed: true });
    }
  }

  function retake() {
    startDraft();
    responsesRef.current = {};
    draft.cancel();
    setResponses({});
    setScore(null);
    setStaleScore(false);
    setNotice({ text: t("New practice attempt. Your previous attempt is unchanged."), failed: false });
  }

  const hasResponse = anyResponse(responses);
  const resultByItem = new Map(score?.results.map((result) => [result.itemId, result]) ?? []);

  return (
    <div className="mt-3.5 mb-1">
      {mode === "table" ? (
        <div className="table-scroll max-w-full overflow-x-auto overscroll-x-contain my-[18px]">
          <table className="border-collapse min-w-full text-(length:--type-label)">
            <thead>
              <tr>
                <th
                  scope="col"
                  className="text-left p-3 border border-border align-top whitespace-pre-wrap min-w-[110px] bg-table-head font-semibold text-primary"
                >
                  #
                </th>
                {definition.columns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className="text-left p-3 border border-border align-top whitespace-pre-wrap min-w-[110px] bg-table-head font-semibold text-primary"
                  >
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {definition.rows.map((row) => (
                <tr key={row.index} className="even:[&>td]:bg-vocabulary-hover">
                  <th
                    scope="row"
                    className="text-left p-3 border border-border align-top whitespace-pre-wrap min-w-[110px] bg-table-head font-semibold text-primary"
                  >
                    {row.index + 1}
                  </th>
                  {definition.columns.map((column) => {
                    const cell = row.values[column.key];
                    const blank = cell === undefined || (cell ?? "").trim().length === 0;
                    const key = tableResponseKey(row.index, column.key);
                    const result = resultByItem.get(key);
                    return (
                      <td
                        key={column.key}
                        className="text-left p-3 border border-border align-top whitespace-pre-wrap min-w-[110px]"
                      >
                        {blank ? (
                          <>
                            <Input
                              id={`${key}-input`}
                              className="min-w-[130px]"
                              aria-label={`${column.label}, row ${row.index + 1}`}
                              aria-describedby={result ? `${key}-feedback` : undefined}
                              value={typeof responses[key] === "string" ? responses[key] : ""}
                              maxLength={10000}
                              autoComplete="off"
                              spellCheck={false}
                              onChange={(event) => update(key, event.target.value)}
                            />
                            {result ? (
                              <span id={`${key}-feedback`}>
                                <ResultNote
                                  result={result}
                                  accepted={(row.answers[column.key] ?? []).join(" / ")}
                                />
                              </span>
                            ) : null}
                          </>
                        ) : (
                          cell
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        definition.items.map((item, index) => {
          const value = responses[item.id];
          const result = resultByItem.get(item.id);
          if (mode === "multi_blank" && item.blanks.length)
            return (
              <BlankItem
                key={item.id}
                item={item}
                values={Array.isArray(value) ? value : []}
                result={result}
                onChange={(next) => update(item.id, next)}
              />
            );
          if (mode === "ordering" && item.tokens.length > 1)
            return (
              <OrderingItem
                key={item.id}
                item={item}
                order={Array.isArray(value) ? value : []}
                result={result}
                onChange={(next) => update(item.id, next)}
              />
            );
          return (
            <SingleItem
              key={item.id}
              item={item}
              fieldId={`${definition.id}-item-${index + 1}`}
              value={typeof value === "string" ? value : ""}
              options={definition.options}
              result={result}
              onChange={(next) => update(item.id, next)}
            />
          );
        })
      )}

      <div className="flex flex-wrap gap-2.5 my-3.5">
        <Button
          type="button"
          className="h-auto min-h-11"
          disabled={!hasResponse}
          onClick={() => {
            const result = scoreExercise(definition, responsesRef.current);
            if (!result) {
              setNotice({ text: t("This exercise has no supplied answer key, so it cannot be checked."), failed: true });
              return;
            }
            setScore(result);
            setStaleScore(false);
            setNotice(null);
          }}
        >
          <T>Check answers</T>
        </Button>
        {score && !submitted ? (
          <Button type="button" variant="secondary" className="h-auto min-h-11" onClick={() => void submit()}>
            <T>Save attempt</T>
          </Button>
        ) : null}
        {score || notice ? (
          <Button type="button" variant="ghost" className="h-auto min-h-11" onClick={retake}>
            <RotateCcw aria-hidden="true" />
            <T>Practice again</T>
          </Button>
        ) : null}
      </div>

      {score ? (
        <Alert variant={score.score === 100 ? "success" : score.score === 0 ? "warning" : "info"}>
          <p className="exercise-score-value m-0 mb-1 text-(length:--type-section) font-[650]">
            <T>Score</T> {score.score} / 100
          </p>
          <p className="text-(length:--type-label)">
            <T params={{ earned: score.earnedPoints, max: score.maxPoints }}>{"{earned} of {max} points. This is personal practice feedback, not a textbook grade, and it does not mark the section studied."}</T>
          </p>
          {staleScore ? (
            <p className="text-(length:--type-label)">
              <T>Saved from an earlier version of this exercise. Check the current text to review per-item feedback.</T>
            </p>
          ) : null}
        </Alert>
      ) : null}

      {notice ? <Alert variant={notice.failed ? "error" : "success"}>{notice.text}</Alert> : null}
    </div>
  );
}
