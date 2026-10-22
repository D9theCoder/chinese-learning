"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import type { ExerciseDefinition, ExerciseItem } from "@/lib/exercises/types";
import {
  EVALUATOR_VERSION,
  scoreExercise,
  tableResponseKey,
  type ExerciseItemResult,
  type ExerciseResponseMap,
  type ExerciseScore,
} from "@/lib/exercises/scoring";
import { draftAttempt, scoredAttempt } from "@/lib/exercises/attempts";
import {
  useExerciseAttempt,
  type ExerciseAttemptSession,
} from "./use-exercise-attempt";

/** Radix rejects empty item values; the blank answer stays empty in storage. */
const UNSELECTED_OPTION = "__unselected__";

function ItemPrompt({ item }: { item: ExerciseItem }) {
  return (
    <span className="exercise-item-prompt">
      {item.promptZh && item.number !== undefined ? `${item.number}. ` : null}
      {item.promptZh ?? `Item ${item.number ?? ""}`}
      {item.promptPinyin ? (
        <>
          {" "}
          <PinyinText>{item.promptPinyin}</PinyinText>
        </>
      ) : null}
      {item.promptEn ? (
        <span className="exercise-prompt-en">{item.promptEn}</span>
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
      className={`exercise-feedback ${result.correct ? "correct" : "wrong"}`}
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
          onValueChange={(next) =>
            onChange(next === UNSELECTED_OPTION ? "" : next)
          }
        >
          <SelectTrigger
            id={fieldId}
            aria-describedby={result ? `${fieldId}-feedback` : undefined}
          >
            <SelectValue placeholder="Choose…" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={UNSELECTED_OPTION}>Choose…</SelectItem>
            {options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
            {value && !options.includes(value) ? (
              <SelectItem value={value}>{value}</SelectItem>
            ) : null}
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
    <fieldset className="exercise-item">
      <legend>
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
                <span id={`${fieldId}-feedback`} className="exercise-feedback wrong">
                  {`Accepted: ${accepted.join(" / ")}.`}
                </span>
              ) : undefined
            }
          >
            <Input
              id={fieldId}
              value={values[index] ?? ""}
              maxLength={10000}
              aria-describedby={
                result && !result.correct ? `${fieldId}-feedback` : undefined
              }
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                const next = item.blanks.map(
                  (_, blank) => values[blank] ?? "",
                );
                next[index] = event.target.value;
                onChange(next);
              }}
            />
          </Field>
        );
      })}
      {result ? (
        <p className="exercise-feedback">
          {result.earned} of {result.max} blanks correct.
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
  const toggle = (index: number) => {
    const key = String(index);
    onChange(
      order.includes(key)
        ? order.filter((entry) => entry !== key)
        : [...order, key],
    );
  };
  return (
    <fieldset className="exercise-item">
      <legend>
        <ItemPrompt item={item} />
      </legend>
      <div className="exercise-tokens" role="group" aria-label="Word tiles">
        {item.tokens.map((token, index) => (
          <Button
            key={`${token}-${index}`}
            type="button"
            variant="outline"
            aria-pressed={order.includes(String(index))}
            onClick={() => toggle(index)}
          >
            {token}
          </Button>
        ))}
      </div>
      <div className="exercise-order" aria-label="Chosen order">
        {order.length ? (
          order.map((entry, position) => (
            <span key={entry} className="exercise-order-token">
              {position + 1}. {item.tokens[Number(entry)]}
            </span>
          ))
        ) : (
          <span className="small muted">Choose the tiles in sentence order.</span>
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
  if (!session.loaded && !session.failed)
    return <p className="small muted">Loading saved responses…</p>;
  return (
    <>
      {session.failed ? (
        <Alert variant="error">
          Saved responses could not be read. Check browser storage.
        </Alert>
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

/**
 * Reads a submitted score back from storage. Per-item results only travel with
 * the answers that produced them: when the source or evaluator changed, the
 * historical score stays visible but obsolete correctness does not attach to
 * the current inputs.
 */
function readSavedScore(
  attempt: ExerciseAttemptSession["latest"],
  revision: string,
): { score: ExerciseScore; stale: boolean } | null {
  if (!attempt || !attempt.completed || attempt.grading !== "scored")
    return null;
  const { score, earnedPoints, maxPoints } = attempt;
  if (
    typeof score !== "number" ||
    typeof earnedPoints !== "number" ||
    typeof maxPoints !== "number"
  )
    return null;
  const stale =
    attempt.corpusRevision !== revision ||
    attempt.evaluatorVersion !== EVALUATOR_VERSION;
  return {
    score: {
      score,
      earnedPoints,
      maxPoints,
      results: stale ? [] : (attempt.itemResults ?? []),
    },
    stale,
  };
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
  const { identity, startDraft, markSubmitted } = session;
  const initialResponses = useMemo(
    () =>
      Object.fromEntries(
        (session.latest?.responses ?? []).map((entry) => [
          entry.itemId,
          entry.value,
        ]),
      ),
    [session.latest],
  );
  const [responses, setResponses] =
    useState<ExerciseResponseMap>(initialResponses);
  const savedScore = useMemo(
    () => readSavedScore(session.latest, revision),
    [session.latest, revision],
  );
  const [score, setScore] = useState<ExerciseScore | null>(
    () => savedScore?.score ?? null,
  );
  const [staleScore, setStaleScore] = useState(
    () => savedScore?.stale ?? false,
  );
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const responsesRef = useRef<ExerciseResponseMap>(initialResponses);
  const timer = useRef<number | undefined>(undefined);

  // A pending draft write must not outlive the component.
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const mode = definition.scoring?.mode;
  const submitted = identity.current.submitted;

  async function persistDraft() {
    if (identity.current.submitted) return;
    try {
      await db.exerciseAttempts.put(
        draftAttempt(definition.id, identity.current, responsesRef.current),
      );
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
      setMessage(
        "Your response could not be saved. Keep a copy and check browser storage.",
      );
    }
  }

  function update(itemId: string, value: string | string[]) {
    if (identity.current.submitted) startDraft();
    const next = { ...responsesRef.current, [itemId]: value };
    responsesRef.current = next;
    setResponses(next);
    setScore(null);
    setStaleScore(false);
    setMessage("");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void persistDraft(), 300);
  }

  async function submit() {
    if (!score) return;
    window.clearTimeout(timer.current);
    try {
      await db.exerciseAttempts.put(
        scoredAttempt(
          definition.id,
          identity.current,
          responsesRef.current,
          score,
          revision,
        ),
      );
      markSubmitted();
      setSaveFailed(false);
      setMessage(
        `Attempt saved: ${score.earnedPoints} of ${score.maxPoints} points.`,
      );
    } catch {
      setSaveFailed(true);
      setMessage(
        "Your attempt could not be saved. Keep a copy and check browser storage.",
      );
    }
  }

  function retake() {
    startDraft();
    responsesRef.current = {};
    window.clearTimeout(timer.current);
    setResponses({});
    setScore(null);
    setStaleScore(false);
    setMessage("New practice attempt. Your previous attempt is unchanged.");
    setSaveFailed(false);
  }

  const hasResponse = Object.values(responses).some((value) =>
    Array.isArray(value)
      ? value.some((entry) => entry.trim())
      : value.trim(),
  );
  const resultByItem = new Map(
    score?.results.map((result) => [result.itemId, result]) ?? [],
  );

  return (
    <div className="exercise-runner">
      {mode === "table" ? (
        <div className="table-scroll">
          <table className="source-table exercise-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                {definition.columns.map((column) => (
                  <th key={column.key} scope="col">
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {definition.rows.map((row) => (
                <tr key={row.index}>
                  <th scope="row">{row.index + 1}</th>
                  {definition.columns.map((column) => {
                    const cell = row.values[column.key];
                    const blank =
                      cell === undefined || (cell ?? "").trim().length === 0;
                    const key = tableResponseKey(row.index, column.key);
                    const result = resultByItem.get(key);
                    return (
                      <td key={column.key}>
                        {blank ? (
                          <>
                            <Input
                              id={`${key}-input`}
                              aria-label={`${column.label}, row ${row.index + 1}`}
                              aria-describedby={
                                result ? `${key}-feedback` : undefined
                              }
                              value={
                                typeof responses[key] === "string"
                                  ? responses[key]
                                  : ""
                              }
                              maxLength={10000}
                              autoComplete="off"
                              spellCheck={false}
                              onChange={(event) =>
                                update(key, event.target.value)
                              }
                            />
                            {result ? (
                              <span id={`${key}-feedback`}>
                                <ResultNote
                                  result={result}
                                  accepted={(row.answers[column.key] ?? []).join(
                                    " / ",
                                  )}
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

      <div className="exercise-actions">
        <Button
          type="button"
          disabled={!hasResponse}
          onClick={() => {
            const result = scoreExercise(definition, responsesRef.current);
            if (!result) {
              setSaveFailed(true);
              setMessage(
                "This exercise has no supplied answer key, so it cannot be checked.",
              );
              return;
            }
            setSaveFailed(false);
            setScore(result);
            setStaleScore(false);
            setMessage("");
          }}
        >
          Check answers
        </Button>
        {score && !submitted ? (
          <Button type="button" variant="secondary" onClick={() => void submit()}>
            Save attempt
          </Button>
        ) : null}
        {score || message ? (
          <Button type="button" variant="ghost" onClick={retake}>
            <RotateCcw aria-hidden="true" />
            Practice again
          </Button>
        ) : null}
      </div>

      {score ? (
        <Alert
          variant={
            score.score === 100
              ? "success"
              : score.score === 0
                ? "warning"
                : "info"
          }
        >
          <p className="exercise-score-value">Score {score.score} / 100</p>
          <p className="small">
            {score.earnedPoints} of {score.maxPoints} points. This is personal
            practice feedback, not a textbook grade, and it does not mark the
            section studied.
          </p>
          {staleScore ? (
            <p className="small">
              Saved from an earlier version of this exercise. Check the current
              text to review per-item feedback.
            </p>
          ) : null}
        </Alert>
      ) : null}

      {message ? (
        <Alert variant={saveFailed ? "error" : "success"}>{message}</Alert>
      ) : null}
    </div>
  );
}
