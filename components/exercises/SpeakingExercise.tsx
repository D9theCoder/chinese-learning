"use client";

import { useEffect, useRef, useState } from "react";
import { MicIcon, RestartIcon, StopIcon } from "@/components/icons";
import { db, type SelfRating } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { SelfRatingSelect } from "./SelfRatingSelect";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseDefinition } from "@/lib/exercises/types";
import { scoreExercise, type ExerciseResponseMap, type ExerciseScore } from "@/lib/exercises/scoring";
import {
  hasResponse,
  readSavedScore,
  savedResponses,
  scoredAttempt,
  selfRatedAttempt,
} from "@/lib/exercises/attempts";
import { createVoiceRecorder, type VoiceRecorder, type VoiceRecorderState } from "@/lib/speech/recorder";
import {
  createSpeechRecognition,
  type RecognitionState,
  type SpeechRecognitionAdapter,
} from "@/lib/speech/recognition";
import { AttemptGate, scoreTone } from "./AttemptGate";
import { quietDraftReport, useAttemptDraft, type ExerciseAttemptSession, type Notice } from "./use-exercise-attempt";
import { cn } from "cn";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { maxAnswerLength } from "@/lib/exercises/attempts";

const exerciseFeedbackClass = "block mt-1.5 mb-0 mx-0 text-(length:--type-label) leading-[1.5]";

export function SpeakingExercise({
  definition,
  revision,
  scored,
}: {
  definition: ExerciseDefinition;
  revision: string;
  scored: boolean;
}) {
  return (
    <AttemptGate
      exerciseId={definition.id}
      loading={<T>Loading saved practice…</T>}
      failed={<T>Saved practice could not be read. Check browser storage.</T>}
    >
      {(session) => <SpeakingForm definition={definition} revision={revision} scored={scored} session={session} />}
    </AttemptGate>
  );
}

function SpeakingForm({
  definition,
  revision,
  scored,
  session,
}: {
  definition: ExerciseDefinition;
  revision: string;
  scored: boolean;
  session: ExerciseAttemptSession;
}) {
  const t = useT();
  const { identity, startDraft, markSubmitted } = session;
  const initialResponses = savedResponses(session.latest);
  const [responses, setResponses] = useState<ExerciseResponseMap>(initialResponses);
  const [rating, setRating] = useState<SelfRating | "">(session.latest?.selfRating ?? "");
  const initialItemId = definition.items[0]?.id ?? "response";
  const [activeItemId, setActiveItemId] = useState(initialItemId);
  const [saved] = useState(() => readSavedScore(session.latest, revision));
  const [score, setScore] = useState<ExerciseScore | null>(saved?.score ?? null);
  const staleScore = score !== null && score === saved?.score && saved.stale;
  const [notice, setNotice] = useState<Notice>(null);
  const [recorder, setRecorder] = useState<VoiceRecorderState>({
    status: "idle",
    message: "",
    url: null,
  });
  const [recognition, setRecognition] = useState<RecognitionState>({
    status: "checking",
    message: t("Checking on-device Mandarin speech recognition…"),
    transcript: "",
    canInstall: false,
    canCheck: false,
  });
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionAdapter | null>(null);
  const responsesRef = useRef<ExerciseResponseMap>(initialResponses);
  const activeItemRef = useRef(initialItemId);
  const draft = useAttemptDraft(
    definition.id,
    session,
    () => responsesRef.current,
    quietDraftReport(setNotice, t),
  );

  useEffect(() => {
    const voice = createVoiceRecorder(setRecorder);
    const adapter = createSpeechRecognition((state) => {
      setRecognition(state);
      if (!state.transcript) return;
      const itemId = activeItemRef.current;
      if (!itemId) return;
      if (identity.current.submitted) startDraft();
      const next = { ...responsesRef.current, [itemId]: state.transcript };
      responsesRef.current = next;
      setResponses(next);
      setScore(null);
      draft.schedule();
    });
    recorderRef.current = voice;
    recognitionRef.current = adapter;
    return () => {
      voice.dispose();
      adapter.dispose();
      recorderRef.current = null;
      recognitionRef.current = null;
    };
    // The adapters own device resources for the lifetime of this form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function edit(value: string) {
    if (!activeItemId) return;
    if (identity.current.submitted) startDraft();
    const next = { ...responsesRef.current, [activeItemId]: value };
    responsesRef.current = next;
    setResponses(next);
    setScore(null);
    setNotice(null);
    draft.schedule();
  }

  function changeRating(value: SelfRating | "") {
    // Re-rating after a save records a new attempt instead of rewriting it.
    if (identity.current.submitted) startDraft();
    setRating(value);
    setNotice(null);
  }

  function compare() {
    const result = scoreExercise(definition, responsesRef.current);
    if (!result) {
      setNotice({ text: t("This exercise has no supplied answer key to compare with."), failed: true });
      return;
    }
    setScore(result);
    setNotice(null);
  }

  async function saveScored() {
    if (!score) return;
    draft.cancel();
    try {
      await db.exerciseAttempts.put(
        scoredAttempt(definition.id, identity.current, responsesRef.current, score, revision),
      );
      markSubmitted();
      setNotice({ text: t("Attempt saved: {earned} of {max} content points.", { earned: score.earnedPoints, max: score.maxPoints }), failed: false });
    } catch {
      setNotice({ text: t("Your attempt could not be saved. Keep a copy and check browser storage."), failed: true });
    }
  }

  async function saveSelfRated() {
    if (!rating) return;
    draft.cancel();
    try {
      await db.exerciseAttempts.put(
        selfRatedAttempt(definition.id, identity.current, responsesRef.current, rating),
      );
      markSubmitted();
      setNotice({ text: t("Saved as self-rated speaking practice. No automatic correctness score was applied."), failed: false });
    } catch {
      setNotice({ text: t("Your practice could not be saved. Keep a copy and check browser storage."), failed: true });
    }
  }

  function retake() {
    startDraft();
    responsesRef.current = {};
    draft.cancel();
    setResponses({});
    setScore(null);
    setRating("");
    setNotice({ text: t("New practice attempt. Your previous attempt is unchanged."), failed: false });
  }

  const activeValue = activeItemId ? responses[activeItemId] : undefined;
  const transcript = typeof activeValue === "string" ? activeValue : "";
  const hasTranscript = hasResponse(responses);
  const transcriptId = `${definition.id}-transcript`;
  const activeItem = definition.items.find((item) => item.id === activeItemId) ?? definition.items[0];

  return (
    <div className="mt-3.5 mb-1 mx-0 exercise-runner">
      <fieldset className="exercise-item">
        <legend><T>Record and listen</T></legend>
        <p className="small muted">
          <T>Audio stays in this browser and is never uploaded or saved with your attempt.</T>
        </p>
        <div className="flex flex-wrap gap-2.5 my-3.5 mx-0 exercise-actions">
          {recorder.status === "recording" ? (
            <Button type="button" onClick={() => recorderRef.current?.stop()}>
              <StopIcon aria-hidden="true" />
              <T>Stop recording</T>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={recorder.status === "requesting" || recorder.status === "unsupported"}
              onClick={() => void recorderRef.current?.start()}
            >
              <MicIcon aria-hidden="true" />
              {recorder.status === "requesting" ? t("Requesting access…") : t("Record yourself")}
            </Button>
          )}
        </div>
        {recorder.url ? (
          <audio
            className="w-full mt-2.5 mb-0 mx-0"
            controls
            src={recorder.url}
            aria-label={t("Your recording")}
          />
        ) : null}
        {recorder.message ? (
          recorder.status === "error" ? (
            <Alert variant="error">{recorder.message}</Alert>
          ) : (
            <p className={cn(exerciseFeedbackClass, "exercise-feedback")} role="status">
              {recorder.message}
            </p>
          )
        ) : null}
      </fieldset>

      <fieldset className="exercise-item">
        <legend><T>On-device transcript</T></legend>
        {recognition.status === "error" ? (
          <Alert variant="error">{recognition.message}</Alert>
        ) : (
          <p
            className={cn(exerciseFeedbackClass, "exercise-feedback")}
            role="status"
            aria-busy={
              recognition.status === "installing" ||
              recognition.status === "downloading" ||
              recognition.status === "checking"
            }
          >
            {recognition.message}
          </p>
        )}
        <div className="flex flex-wrap gap-2.5 my-3.5 mx-0 exercise-actions">
          {recognition.canInstall ? (
            <Button type="button" variant="secondary" onClick={() => void recognitionRef.current?.install()}>
              <T>Install language pack</T>
            </Button>
          ) : null}
          {recognition.canCheck && !recognition.canInstall ? (
            <Button
              type="button"
              variant={
                recognition.status === "error" || recognition.status === "unsupported" ? "ghost" : "secondary"
              }
              onClick={() => void recognitionRef.current?.check()}
            >
              {recognition.status === "idle"
                ? t("Check on-device recognition")
                : recognition.status === "error" || recognition.status === "unsupported"
                  ? t("Recheck support")
                  : t("Check again")}
            </Button>
          ) : null}
          {recognition.status === "recording" ? (
            <Button type="button" onClick={() => recognitionRef.current?.stop()}>
              <StopIcon aria-hidden="true" />
              <T>Stop listening</T>
            </Button>
          ) : null}
          {recognition.status === "ready" || recognition.status === "result" ? (
            <Button type="button" variant="secondary" onClick={() => recognitionRef.current?.start()}>
              <MicIcon aria-hidden="true" />
              <T>Start listening</T>
            </Button>
          ) : null}
        </div>
        <p className="small muted">
          <T>Recognition is used only when the browser can process Mandarin on this device. This app does not fall back to cloud recognition.</T>
        </p>
      </fieldset>

      {definition.items.length > 1 ? (
        <Field label={t("Transcript for")} htmlFor={`${transcriptId}-item`}>
          <Select
            value={activeItemId}
            onValueChange={(next) => {
              activeItemRef.current = next;
              setActiveItemId(next);
            }}
          >
            <SelectTrigger id={`${transcriptId}-item`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">
              {definition.items.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {`${item.number ?? ""}. ${item.promptZh ?? item.id}`.trim()}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      ) : null}

      {activeItem ? (
        <p className="block m-0">
          {activeItem.promptZh}
          {activeItem.promptPinyin ? (
            <>
              {" "}
              <PinyinText>{activeItem.promptPinyin}</PinyinText>
            </>
          ) : null}
        </p>
      ) : null}

      <Field
        label={scored ? t("What you said") : t("Transcript or notes (optional)")}
        htmlFor={transcriptId}
        helpId={`${transcriptId}-help`}
        help="Edit the transcript before comparing; recognition can mishear. A content match estimate measures words, never tones or pronunciation."
      >
        <Textarea
          id={transcriptId}
          rows={3}
          maxLength={maxAnswerLength}
          value={transcript}
          placeholder={t("Type or dictate what you said")}
          aria-describedby={`${transcriptId}-help`}
          onChange={(event) => edit(event.target.value)}
        />
      </Field>

      {scored ? (
        <div className="flex flex-wrap gap-2.5 my-3.5 mx-0 exercise-actions">
          <Button type="button" disabled={!hasTranscript} onClick={compare}>
            <T>Compare content</T>
          </Button>
          {score && !identity.current.submitted ? (
            <Button type="button" variant="secondary" onClick={() => void saveScored()}>
              <T>Save attempt</T>
            </Button>
          ) : null}
          {score || notice ? (
            <Button type="button" variant="ghost" onClick={retake}>
              <RestartIcon aria-hidden="true" />
              <T>Practice again</T>
            </Button>
          ) : null}
        </div>
      ) : null}

      {score ? (
        <>
          <Alert variant={scoreTone(score.score)}>
            <p className="mt-0 mb-1 mx-0 text-(length:--type-section) font-[650] exercise-score-value">
              <T>Content match</T> {score.score} / 100
            </p>
            <p className="small">
              <T params={{ earned: score.earnedPoints, max: score.maxPoints }}>{"{earned} of {max} content points. This compares words only; it is not a pronunciation or tone score."}</T>
            </p>
            {staleScore ? (
              <p className="small">
                <T>Saved from an earlier version of this exercise. Check the current text to review per-item feedback.</T>
              </p>
            ) : null}
          </Alert>
          {definition.items.map((item) => {
            const result = score.results.find((entry) => entry.itemId === item.id);
            if (!result) return null;
            return (
              <p
                key={item.id}
                className={`block mt-1.5 mb-0 mx-0 text-(length:--type-label) leading-[1.5] exercise-feedback ${
                  result.correct ? "correct" : "wrong"
                }`}
              >
                {`${item.number ?? ""}. ${item.promptZh ?? item.id}`.trim()}
                {`: ${Math.round(result.earned * 100)}% content match estimate.`}
                {result.correct ? "" : ` Expected: ${item.answers.join(" / ")}.`}
              </p>
            );
          })}
        </>
      ) : null}

      <SelfRatingSelect
        id={`${transcriptId}-rating`}
        label={t("Self-rating")}
        help={
          scored
            ? t("Use this when on-device recognition is unavailable or when you only want your own judgement.")
            : t("Self-rating is your own judgement. It does not enroll review cards or mark the section studied.")
        }
        value={rating}
        onChange={changeRating}
      />

      <div className="flex flex-wrap gap-2.5 my-3.5 mx-0 exercise-actions">
        <Button
          type="button"
          variant={scored ? "ghost" : "default"}
          disabled={!rating}
          onClick={() => void saveSelfRated()}
        >
          <T>Save self-rated practice</T>
        </Button>
      </div>

      {notice ? <Alert variant={notice.failed ? "error" : "success"}>{notice.text}</Alert> : null}
    </div>
  );
}
