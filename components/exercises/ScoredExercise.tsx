"use client";

import { useMemo, useRef, useState } from "react";
import { ChecklistIcon, ChevronLeftIcon, ChevronRightIcon, KeyboardIcon, RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { Input } from "@/components/ui/input";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Progress, type ProgressCellState } from "@/components/ui/progress";
import { ResultBand } from "@/components/ui/result-band";
import { Seal } from "@/components/ui/seal";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import type { ExerciseDefinition, ExerciseItem } from "@/lib/exercises/types";
import {
  scoreExercise,
  tableResponseKey,
  type ExerciseItemResult,
  type ExerciseResponseMap,
  type ExerciseScore,
} from "@/lib/exercises/scoring";
import {
  hasResponse as anyResponse,
  maxAnswerLength,
  readSavedScore,
  savedResponses,
  scoredAttempt,
} from "@/lib/exercises/attempts";
import { missedAnswerTexts } from "@/lib/exercises/misses";
import { recordExerciseMisses } from "@/lib/review/queue-hints.client";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AttemptGate, scoreTone } from "./AttemptGate";
import { quietDraftReport, useAttemptDraft, type ExerciseAttemptSession, type Notice } from "./use-exercise-attempt";

type PromptEntry =
  | { kind: "item"; id: string; item: ExerciseItem }
  | { kind: "table_row"; id: string; row: ExerciseDefinition["rows"][number]; blankColumns: string[] };

function deterministicOrder(values: readonly string[], seedKey: string): string[] {
  const copy = [...values];
  if (copy.length <= 1) return copy;
  let hash = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    hash ^= seedKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0 || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const j = state % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildChoicePool(definition: ExerciseDefinition): string[] {
  if (definition.options.length > 0) return definition.options;
  const seen = new Set<string>();
  const collected: string[] = [];
  const push = (val: string | undefined) => {
    const trimmed = val?.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    collected.push(trimmed);
  };
  for (const item of definition.items) {
    if (item.answers.length) push(item.answers[0]);
    for (const blank of item.blanks) push(blank[0]);
  }
  for (const row of definition.rows) {
    for (const column of definition.columns) {
      const cell = row.values[column.key];
      if (cell !== null && cell !== undefined && cell.trim().length > 0) continue;
      const accepted = row.answers[column.key];
      if (accepted?.length) push(accepted[0]);
    }
  }
  return deterministicOrder(collected, definition.id);
}

function buildPrompts(definition: ExerciseDefinition): PromptEntry[] {
  if (definition.scoring?.mode === "table") {
    const rows: PromptEntry[] = [];
    for (const row of definition.rows) {
      const blankColumns = definition.columns
        .map((column) => column.key)
        .filter((key) => {
          const cell = row.values[key];
          return (cell === null || cell === undefined || cell.trim().length === 0) && (row.answers[key]?.length ?? 0) > 0;
        });
      if (blankColumns.length) {
        rows.push({ kind: "table_row", id: `row-${row.index}`, row, blankColumns });
      }
    }
    return rows;
  }
  return definition.items.map((item) => ({ kind: "item", id: item.id, item }));
}

function ItemPrompt({ item }: { item: ExerciseItem }) {
  const t = useT();
  return (
    <span className="block m-0">
      {item.promptZh && item.number !== undefined ? `${item.number}. ` : null}
      {item.promptZh ?? t("Item {number}", { number: item.number ?? "" }).trim()}
      {item.promptPinyin ? (
        <>
          {" "}
          <PinyinText>{item.promptPinyin}</PinyinText>
        </>
      ) : null}
      {item.promptEn ? (
        <span className="block mt-1 text-(length:--type-label) font-normal text-muted-foreground">
          {item.promptEn}
        </span>
      ) : null}
    </span>
  );
}

function promptLabelText(prompt: PromptEntry, definition: ExerciseDefinition, t: ReturnType<typeof useT>): string {
  if (prompt.kind === "item") {
    const prefix = prompt.item.number !== undefined ? `${prompt.item.number}. ` : "";
    return `${prefix}${prompt.item.promptZh ?? prompt.item.promptEn ?? prompt.item.id}`;
  }
  const given = definition.columns
    .filter((col) => !prompt.blankColumns.includes(col.key))
    .map((col) => prompt.row.values[col.key])
    .filter(Boolean)
    .join(" · ");
  const row = t("Row {number}", { number: prompt.row.index + 1 });
  return given ? `${row}: ${given}` : row;
}

function acceptedTextForPrompt(prompt: PromptEntry, definition: ExerciseDefinition): string {
  if (prompt.kind === "item") {
    const mode = definition.scoring?.mode;
    if (mode === "multi_blank" && prompt.item.blanks.length) {
      return prompt.item.blanks.map((blank) => blank.join(" / ")).join(" · ");
    }
    if (mode === "ordering" && prompt.item.answerOrders.length) {
      return prompt.item.answerOrders.map((tokens) => tokens.join(" ")).join(" / ");
    }
    return prompt.item.answers.join(" / ");
  }
  return prompt.blankColumns
    .map((key) => `${definition.columns.find((c) => c.key === key)?.label ?? key}: ${(prompt.row.answers[key] ?? []).join(" / ")}`)
    .join("; ");
}

function responseHasPromptValue(prompt: PromptEntry, responses: ExerciseResponseMap): boolean {
  if (prompt.kind === "item") {
    const val = responses[prompt.item.id];
    if (Array.isArray(val)) return val.some((entry) => entry.trim().length > 0);
    return typeof val === "string" && val.trim().length > 0;
  }
  return prompt.blankColumns.some((colKey) => {
    const val = responses[tableResponseKey(prompt.row.index, colKey)];
    return typeof val === "string" && val.trim().length > 0;
  });
}

export function ScoredExercise({
  definition,
  revision,
}: {
  definition: ExerciseDefinition;
  revision: string;
}) {
  return (
    <AttemptGate
      exerciseId={definition.id}
      loading={<T>Loading saved responses…</T>}
      failed={<T>Saved responses could not be read. Check that this browser allows site data.</T>}
    >
      {(session) => <ScoredForm definition={definition} revision={revision} session={session} />}
    </AttemptGate>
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
  const { identity, startDraft, submit: storeAttempt } = session;
  const initialResponses = useMemo(() => savedResponses(session.latest), [session.latest]);
  const savedScore = useMemo(() => readSavedScore(session.latest, revision), [session.latest, revision]);
  const prompts = useMemo(() => buildPrompts(definition), [definition]);
  const choicePool = useMemo(() => buildChoicePool(definition), [definition]);

  const [responses, setResponses] = useState<ExerciseResponseMap>(initialResponses);
  const [stepIndex, setStepIndex] = useState(0);
  const [recapScore, setRecapScore] = useState<ExerciseScore | null>(() => savedScore?.score ?? null);
  const [staleScore, setStaleScore] = useState(() => savedScore?.stale ?? false);
  const [showRecap, setShowRecap] = useState(() => Boolean(savedScore));
  const [checkedByItem, setCheckedByItem] = useState<Record<string, ExerciseItemResult>>(() => {
    if (!savedScore || savedScore.stale) return {};
    return Object.fromEntries(savedScore.score.results.map((result) => [result.itemId, result]));
  });
  const [activeCheckPromptId, setActiveCheckPromptId] = useState<string | null>(null);
  const [typingMode, setTypingMode] = useState(() => choicePool.length < 2);
  const [activeBlankIndex, setActiveBlankIndex] = useState(0);
  const [visitedIndices, setVisitedIndices] = useState<number[]>(() => [0]);
  const [notice, setNotice] = useState<Notice>(null);
  const responsesRef = useRef<ExerciseResponseMap>(initialResponses);

  const mode = definition.scoring?.mode;
  const submitted = identity.current.submitted;
  const totalPrompts = prompts.length;
  const safeIndex = totalPrompts > 0 ? Math.max(0, Math.min(stepIndex, totalPrompts - 1)) : 0;
  const currentPrompt = prompts[safeIndex];

  const draft = useAttemptDraft(
    definition.id,
    session,
    () => responsesRef.current,
    quietDraftReport(setNotice, t),
  );

  function update(itemId: string, value: string | string[]) {
    if (identity.current.submitted) startDraft();
    const next = { ...responsesRef.current, [itemId]: value };
    responsesRef.current = next;
    setResponses(next);
    setRecapScore(null);
    setStaleScore(false);
    setNotice(null);
    setActiveCheckPromptId(null);
    setCheckedByItem((prev) => {
      if (!(itemId in prev)) return prev;
      const copy = { ...prev };
      delete copy[itemId];
      return copy;
    });
    draft.schedule();
  }

  function checkCurrentPrompt() {
    if (!currentPrompt) return;
    const full = scoreExercise(definition, responsesRef.current);
    if (!full) {
      setNotice({ text: t("This exercise has no answer key, so it cannot be checked."), failed: true });
      return;
    }
    const keys =
      currentPrompt.kind === "item"
        ? [currentPrompt.item.id]
        : currentPrompt.blankColumns.map((colKey) => tableResponseKey(currentPrompt.row.index, colKey));
    const updates: Record<string, ExerciseItemResult> = {};
    for (const key of keys) {
      const match = full.results.find((res) => res.itemId === key);
      if (match) updates[key] = match;
    }
    setCheckedByItem((prev) => ({ ...prev, ...updates }));
    setVisitedIndices((prev) => (prev.includes(safeIndex) ? prev : [...prev, safeIndex]));
    setActiveCheckPromptId(currentPrompt.id);
    setNotice(null);
  }

  function openRecap() {
    const full = scoreExercise(definition, responsesRef.current);
    if (!full) {
      setNotice({ text: t("This exercise has no answer key, so it cannot be checked."), failed: true });
      return;
    }
    setActiveCheckPromptId(null);
    setRecapScore(full);
    setStaleScore(false);
    setShowRecap(true);
    setNotice(null);
  }

  async function submit() {
    const targetScore = recapScore ?? scoreExercise(definition, responsesRef.current);
    if (!targetScore) return;
    draft.cancel();
    try {
      await storeAttempt((open) => scoredAttempt(definition.id, open, responsesRef.current, targetScore, revision));
      recordExerciseMisses(definition.id, missedAnswerTexts(definition, targetScore));
      setNotice({
        text: t("Attempt saved: {earned} of {max} points.", { earned: targetScore.earnedPoints, max: targetScore.maxPoints }),
        failed: false,
      });
    } catch {
      setNotice({ text: t("Your attempt could not be saved. Keep a copy, then check that this browser can save site data."), failed: true });
    }
  }

  function retake() {
    startDraft();
    responsesRef.current = {};
    draft.cancel();
    setResponses({});
    setCheckedByItem({});
    setActiveCheckPromptId(null);
    setRecapScore(null);
    setStaleScore(false);
    setShowRecap(false);
    setStepIndex(0);
    setActiveBlankIndex(0);
    setVisitedIndices([0]);
    setNotice({ text: t("New practice attempt. Your previous attempt is unchanged."), failed: false });
  }

  function moveStep(nextIndex: number) {
    const clamped = Math.max(0, Math.min(nextIndex, Math.max(0, totalPrompts - 1)));
    setActiveCheckPromptId(null);
    setActiveBlankIndex(0);
    setVisitedIndices((prev) => {
      const withCurrent = prev.includes(safeIndex) ? prev : [...prev, safeIndex];
      return withCurrent.includes(clamped) ? withCurrent : [...withCurrent, clamped];
    });
    setStepIndex(clamped);
  }

  if (!totalPrompts) {
    return (
      <Alert variant="info">
        <T>This exercise has no answer key, so it cannot be checked.</T>
      </Alert>
    );
  }

  // ---- Recap View ----
  if (showRecap && recapScore) {
    const missedPrompts = !staleScore
      ? prompts.filter((prompt) => {
          if (prompt.kind === "item") {
            const res = recapScore.results.find((entry) => entry.itemId === prompt.item.id);
            return res && !res.correct;
          }
          return prompt.blankColumns.some((colKey) => {
            const res = recapScore.results.find(
              (entry) => entry.itemId === tableResponseKey(prompt.row.index, colKey),
            );
            return res && !res.correct;
          });
        })
      : [];

    const recapStates: ProgressCellState[] = prompts.map((prompt) => {
      if (staleScore) return "visited";
      const correct =
        prompt.kind === "item"
          ? Boolean(recapScore.results.find((entry) => entry.itemId === prompt.item.id)?.correct)
          : prompt.blankColumns.every((colKey) =>
              Boolean(
                recapScore.results.find(
                  (entry) => entry.itemId === tableResponseKey(prompt.row.index, colKey),
                )?.correct,
              ),
            );
      return correct ? "finished" : "visited";
    });
    const recapCorrectCount = recapStates.filter((state) => state === "finished").length;
    const recapAria = t("Exercise recap, {finished} of {total} finished", {
      finished: recapCorrectCount,
      total: totalPrompts,
    });

    return (
      <div className="grid gap-4 mt-3.5 mb-1">
        <div className="grid gap-1">
          <div className="text-(length:--type-label) font-semibold text-muted-foreground tabular-nums">
            {recapAria}
          </div>
          <Progress
            cells={totalPrompts <= 20}
            value={recapCorrectCount}
            max={totalPrompts}
            cellStates={recapStates}
            valueText={recapAria}
            complete={recapScore.score === 100}
            aria-label={recapAria}
          />
        </div>
        <Alert variant={scoreTone(recapScore.score)}>
          <div className="flex items-center gap-3 mb-1.5">
            {recapScore.score === 100 ? <Seal /> : null}
            <p className="exercise-score-value m-0 text-(length:--type-section) font-[650]">
              <T>Score</T> {recapScore.score} / 100
            </p>
          </div>
          <p className="text-(length:--type-label) m-0">
            <T params={{ earned: recapScore.earnedPoints, max: recapScore.maxPoints }}>
              {"{earned} of {max} points. This does not mark the section studied."}
            </T>
          </p>
          {staleScore ? (
            <p className="text-(length:--type-label) mt-2 mb-0">
              <T>This attempt is from an earlier version of the exercise. Answer the current version to see feedback for each item.</T>
            </p>
          ) : null}
        </Alert>

        {!staleScore && missedPrompts.length > 0 ? (
          <Card className="p-4.5 gap-3">
            <h4 className="m-0 text-(length:--type-label) font-semibold text-primary">
              <T params={{ count: missedPrompts.length }}>{"Review missed prompts ({count})"}</T>
            </h4>
            <ul className="m-0 pl-4 grid gap-2 text-(length:--type-label)">
              {missedPrompts.map((prompt) => {
                const attempted = responseHasPromptValue(prompt, responses);
                return (
                  <li key={prompt.id}>
                    <span className="font-semibold text-primary">{promptLabelText(prompt, definition, t)}</span>
                    {" — "}
                    {attempted ? (
                      <span className="text-error-text">
                        <T>Answer:</T> {acceptedTextForPrompt(prompt, definition)}
                      </span>
                    ) : (
                      <span className="muted">
                        <T>Not attempted</T>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}

        <div className="flex flex-wrap gap-2.5">
          {!submitted && !staleScore ? (
            <Button type="button" onClick={() => void submit()}>
              <T>Save attempt</T>
            </Button>
          ) : null}
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setShowRecap(false);
              setStepIndex(0);
            }}
          >
            <T>Review questions</T>
          </Button>
          <Button type="button" variant="ghost" onClick={retake}>
            <RestartIcon aria-hidden="true" />
            <T>Practise again</T>
          </Button>
        </div>

        {notice ? <Alert variant={notice.failed ? "error" : "success"}>{notice.text}</Alert> : null}
      </div>
    );
  }

  // ---- Current Single-Prompt State ----
  const currentResult =
    currentPrompt.kind === "item"
      ? checkedByItem[currentPrompt.item.id]
      : undefined;
  const currentRowResults =
    currentPrompt.kind === "table_row"
      ? currentPrompt.blankColumns
          .map((colKey) => checkedByItem[tableResponseKey(currentPrompt.row.index, colKey)])
          .filter((res): res is ExerciseItemResult => Boolean(res))
      : [];
  const isPromptChecked =
    activeCheckPromptId === currentPrompt.id &&
    (currentPrompt.kind === "item"
      ? Boolean(currentResult)
      : currentRowResults.length === currentPrompt.blankColumns.length);
  const promptCorrect =
    currentPrompt.kind === "item"
      ? Boolean(currentResult?.correct)
      : currentRowResults.length > 0 && currentRowResults.every((res) => res.correct);

  const canCheckCurrent = responseHasPromptValue(currentPrompt, responses);
  const canToggleInputMode =
    currentPrompt.kind !== "item" ||
    (mode !== "ordering" && choicePool.length >= 2);
  const hasAnyAnswer = anyResponse(responses);
  const activeStates: ProgressCellState[] = prompts.map((prompt, idx) => {
    const correct =
      prompt.kind === "item"
        ? Boolean(checkedByItem[prompt.item.id]?.correct)
        : prompt.blankColumns.every(
            (colKey) => checkedByItem[tableResponseKey(prompt.row.index, colKey)]?.correct,
          );
    if (correct) return "finished";
    if (idx === safeIndex || visitedIndices.includes(idx)) return "visited";
    return "pending";
  });
  const completedCount = activeStates.filter((state) => state === "finished").length;
  const progressAria = t("Question {current} of {total}, {finished} finished", {
    current: safeIndex + 1,
    total: totalPrompts,
    finished: completedCount,
  });

  return (
    <div className="exercise-scored grid gap-3.5 mt-3.5 mb-1">
      {definition.answerProvenance === "derived" ? (
        <p className="small muted m-0">
          <T>The book prints no answer key. These answers are AI-suggested.</T>
        </p>
      ) : null}
      <div className="flex items-center justify-between gap-2 text-(length:--type-label) font-semibold text-muted-foreground tabular-nums">
        <span>
          <span>
            <T params={{ current: safeIndex + 1, total: totalPrompts }}>{"Question {current} of {total}"}</T>
          </span>
          <span className="muted">
            {" · "}
            <T params={{ count: completedCount }}>{"{count} finished"}</T>
          </span>
        </span>
        {canToggleInputMode ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setTypingMode((prev) => !prev)}
          >
            {typingMode ? <ChecklistIcon aria-hidden="true" /> : <KeyboardIcon aria-hidden="true" />}
            {typingMode ? t("Use choices") : t("Type answer")}
          </Button>
        ) : null}
      </div>

      <Progress
        cells={totalPrompts <= 20}
        value={completedCount}
        max={totalPrompts}
        cellStates={activeStates}
        valueText={progressAria}
        aria-label={progressAria}
      />

      <Card className="p-5 gap-3.5 max-xs:p-4">
        {currentPrompt.kind === "table_row" ? (
          <div className="grid gap-3">
            <p className="m-0 text-(length:--type-label) font-semibold text-primary">
              <T params={{ number: currentPrompt.row.index + 1 }}>{"Row {number}"}</T>
            </p>
            <div className="grid gap-2">
              {definition.columns.map((column) => {
                const isBlank = currentPrompt.blankColumns.includes(column.key);
                const cellVal = currentPrompt.row.values[column.key];
                if (!isBlank) {
                  return (
                    <div key={column.key} className="flex flex-wrap items-baseline justify-between gap-2 py-1.5 border-b border-b-vocabulary-border">
                      <span className="small muted">{column.label}</span>
                      <span className="zh" lang="zh-Hans">{cellVal}</span>
                    </div>
                  );
                }
                const key = tableResponseKey(currentPrompt.row.index, column.key);
                const val = typeof responses[key] === "string" ? responses[key] : "";
                return (
                  <div key={column.key} className="grid gap-2 pt-1">
                    {typingMode || choicePool.length < 2 ? (
                      <Field label={column.label} htmlFor={`${key}-input`}>
                        <Input
                          id={`${key}-input`}
                          value={val}
                          maxLength={maxAnswerLength}
                          autoComplete="off"
                          spellCheck={false}
                          onChange={(event) => update(key, event.target.value)}
                        />
                      </Field>
                    ) : (
                      <div className="grid gap-2">
                        <span className="text-(length:--type-label) font-semibold text-primary">{column.label}</span>
                        <div className="flex flex-wrap gap-2" role="group" aria-label={column.label}>
                          {choicePool.map((option, optIdx) => {
                            const selected = val === option;
                            const tileState = isPromptChecked
                              ? selected
                                ? checkedByItem[key]?.correct
                                  ? "correct"
                                  : "incorrect"
                                : "default"
                              : selected
                                ? "selected"
                                : "default";
                            return (
                              <ChoiceTile
                                key={option}
                                variant="tile"
                                state={tileState}
                                keyHint={optIdx < 9 ? optIdx + 1 : undefined}
                                onClick={() => update(key, selected ? "" : option)}
                              >
                                {option}
                              </ChoiceTile>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : mode === "ordering" && currentPrompt.item.tokens.length > 1 ? (
          <fieldset className="m-0 p-0 border-0 min-w-0 grid gap-3">
            <legend className="p-0 text-(length:--type-body) font-semibold text-primary">
              <ItemPrompt item={currentPrompt.item} />
            </legend>
            {(() => {
              const rawOrder = responses[currentPrompt.item.id];
              const order = Array.isArray(rawOrder) ? rawOrder : [];
              const toggleToken = (tokenIndex: number) => {
                const tokenKey = String(tokenIndex);
                update(
                  currentPrompt.item.id,
                  order.includes(tokenKey)
                    ? order.filter((entry) => entry !== tokenKey)
                    : [...order, tokenKey],
                );
              };
              return (
                <>
                  <div
                    className="flex flex-wrap items-center gap-2 min-h-12 p-3 border border-dashed border-control-border rounded-(--radius-control) bg-muted/40"
                    aria-label={t("Chosen order")}
                  >
                    {order.length ? (
                      order.map((entry, position) => (
                        <ChoiceTile
                          key={`chosen-${entry}`}
                          variant="tile"
                          state={isPromptChecked ? (promptCorrect ? "correct" : "incorrect") : "selected"}
                          onClick={() => toggleToken(Number(entry))}
                        >
                          {position + 1}. {currentPrompt.item.tokens[Number(entry)]}
                        </ChoiceTile>
                      ))
                    ) : (
                      <span className="text-(length:--type-label) text-muted-foreground">
                        <T>Choose the tiles in sentence order.</T>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2" role="group" aria-label={t("Word tiles")}>
                    {currentPrompt.item.tokens.map((token, tokenIndex) => {
                      const used = order.includes(String(tokenIndex));
                      return (
                        <ChoiceTile
                          key={`${token}-${tokenIndex}`}
                          variant="tile"
                          state={used ? "selected" : "default"}
                          disabled={used}
                          onClick={() => toggleToken(tokenIndex)}
                        >
                          {token}
                        </ChoiceTile>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </fieldset>
        ) : mode === "multi_blank" && currentPrompt.item.blanks.length ? (
          <fieldset className="m-0 p-0 border-0 min-w-0 grid gap-3">
            <legend className="p-0 text-(length:--type-body) font-semibold text-primary">
              <ItemPrompt item={currentPrompt.item} />
            </legend>
            {(() => {
              const rawValues = responses[currentPrompt.item.id];
              const values = Array.isArray(rawValues) ? rawValues : [];
              const safeBlank = Math.min(activeBlankIndex, currentPrompt.item.blanks.length - 1);
              return (
                <>
                  {typingMode || choicePool.length < 2 ? (
                    currentPrompt.item.blanks.map((_, blankIdx) => {
                      const fieldId = `${currentPrompt.item.id}-blank-${blankIdx + 1}`;
                      return (
                        <Field key={fieldId} label={t("Blank {number}", { number: blankIdx + 1 })} htmlFor={fieldId}>
                          <Input
                            id={fieldId}
                            value={values[blankIdx] ?? ""}
                            maxLength={maxAnswerLength}
                            autoComplete="off"
                            spellCheck={false}
                            onChange={(event) => {
                              const next = currentPrompt.item.blanks.map((__, b) => values[b] ?? "");
                              next[blankIdx] = event.target.value;
                              update(currentPrompt.item.id, next);
                            }}
                          />
                        </Field>
                      );
                    })
                  ) : (
                    <>
                      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Blanks")}>
                        {currentPrompt.item.blanks.map((_, blankIdx) => {
                          const filled = values[blankIdx] ?? "";
                          const isTarget = safeBlank === blankIdx;
                          return (
                            <ChoiceTile
                              key={`slot-${blankIdx}`}
                              variant="tile"
                              state={
                                isPromptChecked
                                  ? promptCorrect
                                    ? "correct"
                                    : "incorrect"
                                  : isTarget
                                    ? "selected"
                                    : "default"
                              }
                              onClick={() => setActiveBlankIndex(blankIdx)}
                            >
                              {filled
                                ? `${blankIdx + 1}. ${filled}`
                                : t("Blank {number}", { number: blankIdx + 1 })}
                            </ChoiceTile>
                          );
                        })}
                      </div>
                      <div className="flex flex-wrap gap-2" role="group" aria-label={t("Word bank")}>
                        {choicePool.map((option, optIdx) => {
                          const selectedForActive = (values[safeBlank] ?? "") === option;
                          return (
                            <ChoiceTile
                              key={option}
                              variant="tile"
                              state={selectedForActive ? "selected" : "default"}
                              keyHint={optIdx < 9 ? optIdx + 1 : undefined}
                              onClick={() => {
                                const next = currentPrompt.item.blanks.map((__, b) => values[b] ?? "");
                                next[safeBlank] = selectedForActive ? "" : option;
                                update(currentPrompt.item.id, next);
                                if (!selectedForActive && safeBlank + 1 < currentPrompt.item.blanks.length) {
                                  setActiveBlankIndex(safeBlank + 1);
                                }
                              }}
                            >
                              {option}
                            </ChoiceTile>
                          );
                        })}
                      </div>
                    </>
                  )}
                </>
              );
            })()}
          </fieldset>
        ) : (
          // Exact / matching single-item prompt
          <div className="grid gap-3">
            {typingMode || choicePool.length < 2 ? (
              <Field
                label={<ItemPrompt item={currentPrompt.item} />}
                htmlFor={`${definition.id}-item-${safeIndex + 1}`}
              >
                <Input
                  id={`${definition.id}-item-${safeIndex + 1}`}
                  value={typeof responses[currentPrompt.item.id] === "string" ? (responses[currentPrompt.item.id] as string) : ""}
                  maxLength={maxAnswerLength}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => update(currentPrompt.item.id, event.target.value)}
                />
              </Field>
            ) : (
              <>
                <p className="m-0 text-(length:--type-body) font-semibold text-primary">
                  <ItemPrompt item={currentPrompt.item} />
                </p>
                <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={promptLabelText(currentPrompt, definition, t)}>
                  {choicePool.map((option, optIdx) => {
                    const currentVal =
                      typeof responses[currentPrompt.item.id] === "string"
                        ? (responses[currentPrompt.item.id] as string)
                        : "";
                    const selected = currentVal === option;
                    const tileState = isPromptChecked
                      ? selected
                        ? promptCorrect
                          ? "correct"
                          : "incorrect"
                        : "default"
                      : selected
                        ? "selected"
                        : "default";
                    return (
                      <ChoiceTile
                        key={option}
                        role="radio"
                        aria-checked={selected}
                        variant="choice"
                        state={tileState}
                        keyHint={optIdx < 9 ? optIdx + 1 : undefined}
                        onClick={() => update(currentPrompt.item.id, selected ? "" : option)}
                      >
                        {option}
                      </ChoiceTile>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            disabled={safeIndex === 0}
            onClick={() => moveStep(safeIndex - 1)}
          >
            <ChevronLeftIcon aria-hidden="true" />
            <T>Previous</T>
          </Button>
          {safeIndex + 1 < totalPrompts ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => moveStep(safeIndex + 1)}
            >
              <T>Next</T>
              <ChevronRightIcon aria-hidden="true" />
            </Button>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            disabled={!canCheckCurrent}
            onClick={checkCurrentPrompt}
          >
            <T>Check answer</T>
          </Button>
          {hasAnyAnswer && (safeIndex + 1 === totalPrompts || Object.keys(checkedByItem).length > 0) ? (
            <Button type="button" variant="secondary" onClick={openRecap}>
              <T>Finish</T>
            </Button>
          ) : null}
        </div>
      </div>

      {notice ? <Alert variant={notice.failed ? "error" : "success"}>{notice.text}</Alert> : null}

      {isPromptChecked ? (
        <ResultBand
          outcome={promptCorrect ? "correct" : "incorrect"}
          message={
            promptCorrect
              ? currentPrompt.kind === "item" && currentPrompt.item.explanationEn
                ? currentPrompt.item.explanationEn
                : undefined
              : `${t("Answer:")} ${acceptedTextForPrompt(currentPrompt, definition)}${
                  currentPrompt.kind === "item" && currentPrompt.item.explanationEn
                    ? ` · ${currentPrompt.item.explanationEn}`
                    : ""
                }`
          }
          secondaryAction={
            !promptCorrect ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => setActiveCheckPromptId(null)}
              >
                <T>Try again</T>
              </Button>
            ) : undefined
          }
          action={
            safeIndex + 1 < totalPrompts ? (
              <Button type="button" onClick={() => moveStep(safeIndex + 1)}>
                <T>Next question</T>
                <ChevronRightIcon aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" onClick={openRecap}>
                <T>See recap</T>
              </Button>
            )
          }
        />
      ) : null}
    </div>
  );
}
