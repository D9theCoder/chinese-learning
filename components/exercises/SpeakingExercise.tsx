"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square } from "lucide-react";
import { db, type SelfRating } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import type { ExerciseDefinition } from "@/lib/exercises/types";
import {
  scoreExercise,
  type ExerciseResponseMap,
  type ExerciseScore,
} from "@/lib/exercises/scoring";
import {
  draftAttempt,
  scoredAttempt,
  selfRatedAttempt,
} from "@/lib/exercises/attempts";
import {
  createVoiceRecorder,
  type VoiceRecorder,
  type VoiceRecorderState,
} from "@/lib/speech/recorder";
import {
  createSpeechRecognition,
  type RecognitionState,
  type SpeechRecognitionAdapter,
} from "@/lib/speech/recognition";
import {
  useExerciseAttempt,
  type ExerciseAttemptSession,
} from "./use-exercise-attempt";

const RATINGS: readonly SelfRating[] = ["not_yet", "almost", "confident"];
const RATING_LABELS: Record<SelfRating, string> = {
  not_yet: "Not yet — needs more practice",
  almost: "Almost there",
  confident: "Confident",
};
function isRating(value: string): value is SelfRating {
  return value === "not_yet" || value === "almost" || value === "confident";
}
/** Radix rejects empty item values; a blank rating stays unselected. */
const UNSELECTED_RATING = "__unselected__";

export function SpeakingExercise({
  definition,
  revision,
  scored,
}: {
  definition: ExerciseDefinition;
  revision: string;
  scored: boolean;
}) {
  const session = useExerciseAttempt(definition.id);
  if (!session.loaded && !session.failed)
    return <p className="small muted">Loading saved practice…</p>;
  return (
    <>
      {session.failed ? (
        <Alert variant="error">
          Saved practice could not be read. Check browser storage.
        </Alert>
      ) : null}
      <SpeakingForm
        key={session.latest?.id ?? "new"}
        definition={definition}
        revision={revision}
        scored={scored}
        session={session}
      />
    </>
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
  const { identity, startDraft, markSubmitted } = session;
  const initialResponses = Object.fromEntries(
    (session.latest?.responses ?? []).map((entry) => [
      entry.itemId,
      entry.value,
    ]),
  );
  const [responses, setResponses] =
    useState<ExerciseResponseMap>(initialResponses);
  const [rating, setRating] = useState<SelfRating | "">(
    session.latest?.selfRating ?? "",
  );
  const initialItemId = definition.items[0]?.id ?? "response";
  const [activeItemId, setActiveItemId] = useState(initialItemId);
  const [score, setScore] = useState<ExerciseScore | null>(null);
  const [message, setMessage] = useState("");
  const [saveFailed, setSaveFailed] = useState(false);
  const [recorder, setRecorder] = useState<VoiceRecorderState>({
    status: "idle",
    message: "",
    url: null,
  });
  const [recognition, setRecognition] = useState<RecognitionState>({
    status: "checking",
    message: "Checking on-device Mandarin speech recognition…",
    transcript: "",
    canInstall: false,
    canCheck: false,
  });
  const recorderRef = useRef<VoiceRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionAdapter | null>(null);
  const responsesRef = useRef<ExerciseResponseMap>(initialResponses);
  const activeItemRef = useRef(initialItemId);
  const timer = useRef<number | undefined>(undefined);

  // A pending draft write must not outlive the component.
  useEffect(() => () => window.clearTimeout(timer.current), []);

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
    setMessage("");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (identity.current.submitted) return;
      void db.exerciseAttempts
        .put(draftAttempt(definition.id, identity.current, next))
        .catch(() => {});
    }, 300);
  }

  function compare() {
    const result = scoreExercise(definition, responsesRef.current);
    if (!result) {
      setSaveFailed(true);
      setMessage("This exercise has no supplied answer key to compare with.");
      return;
    }
    setSaveFailed(false);
    setScore(result);
    setMessage("");
  }

  async function saveScored() {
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
        `Attempt saved: ${score.earnedPoints} of ${score.maxPoints} content points.`,
      );
    } catch {
      setSaveFailed(true);
      setMessage(
        "Your attempt could not be saved. Keep a copy and check browser storage.",
      );
    }
  }

  async function saveSelfRated() {
    if (!rating) return;
    window.clearTimeout(timer.current);
    try {
      await db.exerciseAttempts.put(
        selfRatedAttempt(
          definition.id,
          identity.current,
          responsesRef.current,
          rating,
        ),
      );
      markSubmitted();
      setSaveFailed(false);
      setMessage(
        "Saved as self-rated speaking practice. No automatic correctness score was applied.",
      );
    } catch {
      setSaveFailed(true);
      setMessage(
        "Your practice could not be saved. Keep a copy and check browser storage.",
      );
    }
  }

  function retake() {
    startDraft();
    responsesRef.current = {};
    window.clearTimeout(timer.current);
    setResponses({});
    setScore(null);
    setRating("");
    setMessage("New practice attempt. Your previous attempt is unchanged.");
    setSaveFailed(false);
  }

  const activeValue = activeItemId ? responses[activeItemId] : undefined;
  const transcript = typeof activeValue === "string" ? activeValue : "";
  const hasTranscript = Object.values(responses).some((value) =>
    Array.isArray(value)
      ? value.some((entry) => entry.trim())
      : value.trim(),
  );
  const transcriptId = `${definition.id}-transcript`;

  return (
    <div className="exercise-runner">
      <fieldset className="exercise-item">
        <legend>Record and listen</legend>
        <p className="small muted">
          Audio stays in this browser and is never uploaded or saved with your
          attempt.
        </p>
        <div className="exercise-actions">
          {recorder.status === "recording" ? (
            <Button type="button" onClick={() => recorderRef.current?.stop()}>
              <Square aria-hidden="true" />
              Stop recording
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              disabled={
                recorder.status === "requesting" ||
                recorder.status === "unsupported"
              }
              onClick={() => void recorderRef.current?.start()}
            >
              <Mic aria-hidden="true" />
              {recorder.status === "requesting"
                ? "Requesting access…"
                : "Record yourself"}
            </Button>
          )}
        </div>
        {recorder.url ? (
          <audio
            className="exercise-recording"
            controls
            src={recorder.url}
            aria-label="Your recording"
          />
        ) : null}
        {recorder.message ? (
          recorder.status === "error" ? (
            <Alert variant="error">{recorder.message}</Alert>
          ) : (
            <p className="exercise-feedback" role="status">
              {recorder.message}
            </p>
          )
        ) : null}
      </fieldset>

      <fieldset className="exercise-item">
        <legend>On-device transcript</legend>
        {recognition.status === "error" ? (
          <Alert variant="error">{recognition.message}</Alert>
        ) : (
          <p
            className="exercise-feedback"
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
        <div className="exercise-actions">
          {recognition.canInstall ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void recognitionRef.current?.install()}
            >
              Install language pack
            </Button>
          ) : null}
          {recognition.canCheck && !recognition.canInstall ? (
            <Button
              type="button"
              variant={
                recognition.status === "error" ||
                recognition.status === "unsupported"
                  ? "ghost"
                  : "secondary"
              }
              onClick={() => void recognitionRef.current?.check()}
            >
              {recognition.status === "idle"
                ? "Check on-device recognition"
                : recognition.status === "error" ||
                    recognition.status === "unsupported"
                  ? "Recheck support"
                  : "Check again"}
            </Button>
          ) : null}
          {recognition.status === "recording" ? (
            <Button type="button" onClick={() => recognitionRef.current?.stop()}>
              <Square aria-hidden="true" />
              Stop listening
            </Button>
          ) : null}
          {recognition.status === "ready" ||
          recognition.status === "result" ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => recognitionRef.current?.start()}
            >
              <Mic aria-hidden="true" />
              Start listening
            </Button>
          ) : null}
        </div>
        <p className="small muted">
          Recognition is used only when the browser can process Mandarin on this
          device. This app does not fall back to cloud recognition.
        </p>
      </fieldset>

      {definition.items.length > 1 ? (
        <Field label="Transcript for" htmlFor={`${transcriptId}-item`}>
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

      {definition.items[0] ? (
        <p className="exercise-item-prompt">
          {definition.items[0].promptZh}
          {definition.items[0].promptPinyin ? (
            <>
              {" "}
              <PinyinText>{definition.items[0].promptPinyin}</PinyinText>
            </>
          ) : null}
        </p>
      ) : null}

      <Field
        label={scored ? "What you said" : "Transcript or notes (optional)"}
        htmlFor={transcriptId}
        helpId={`${transcriptId}-help`}
        help="Edit the transcript before comparing; recognition can mishear. A content match estimate measures words, never tones or pronunciation."
      >
        <Textarea
          id={transcriptId}
          rows={3}
          maxLength={10000}
          value={transcript}
          placeholder="Type or dictate what you said"
          aria-describedby={`${transcriptId}-help`}
          onChange={(event) => edit(event.target.value)}
        />
      </Field>

      {scored ? (
        <div className="exercise-actions">
          <Button
            type="button"
            disabled={!hasTranscript}
            onClick={compare}
          >
            Compare content
          </Button>
          {score ? (
            <Button
              type="button"
              variant="secondary"
              onClick={() => void saveScored()}
            >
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
      ) : null}

      {score ? (
        <>
          <Alert
            variant={
              score.score === 100
                ? "success"
                : score.score === 0
                  ? "warning"
                  : "info"
            }
          >
            <p className="exercise-score-value">
              Content match {score.score} / 100
            </p>
            <p className="small">
              {score.earnedPoints} of {score.maxPoints} content points. This
              compares words only; it is not a pronunciation or tone score.
            </p>
          </Alert>
          {definition.items.map((item) => {
            const result = score.results.find(
              (entry) => entry.itemId === item.id,
            );
            if (!result) return null;
            return (
              <p
                key={item.id}
                className={`exercise-feedback ${
                  result.correct ? "correct" : "wrong"
                }`}
              >
                {`${item.number ?? ""}. ${item.promptZh ?? item.id}`.trim()}
                {`: ${Math.round(result.earned * 100)}% content match estimate.`}
                {result.correct
                  ? ""
                  : ` Expected: ${item.answers.join(" / ")}.`}
              </p>
            );
          })}
        </>
      ) : null}

      <Field
        label="Self-rating"
        htmlFor={`${transcriptId}-rating`}
        helpId={`${transcriptId}-rating-help`}
        help={
          scored
            ? "Use this when on-device recognition is unavailable or when you only want your own judgement."
            : "Self-rating is your own judgement. It does not enroll review cards or mark the section studied."
        }
      >
        <Select
          value={rating || UNSELECTED_RATING}
          onValueChange={(next) =>
            setRating(
              next === UNSELECTED_RATING
                ? ""
                : isRating(next)
                  ? next
                  : "",
            )
          }
        >
          <SelectTrigger
            id={`${transcriptId}-rating`}
            aria-describedby={`${transcriptId}-rating-help`}
          >
            <SelectValue placeholder="Choose a self-rating" />
          </SelectTrigger>
          <SelectContent position="popper" align="start">
            <SelectItem value={UNSELECTED_RATING}>
              Choose a self-rating
            </SelectItem>
            {RATINGS.map((value) => (
              <SelectItem key={value} value={value}>
                {RATING_LABELS[value]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>

      <div className="exercise-actions">
        <Button
          type="button"
          variant={scored ? "ghost" : "default"}
          disabled={!rating}
          onClick={() => void saveSelfRated()}
        >
          Save self-rated practice
        </Button>
      </div>

      {message ? (
        <Alert variant={saveFailed ? "error" : "success"}>{message}</Alert>
      ) : null}
    </div>
  );
}
