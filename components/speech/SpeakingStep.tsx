"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRightIcon, CheckIcon, DownloadIcon, MicIcon, RestartIcon, SkipIcon, SpeakerIcon, StopIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Seal } from "@/components/ui/seal";
import { PinyinText } from "@/components/ui/pinyin-text";
import { usePronunciation } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import type { PinyinLexicon } from "@/lib/corpus/pinyin";
import type { Tone } from "@/lib/quiz/tones";
import {
  createSpeechRecognition,
  type RecognitionState,
  type SpeechRecognitionAdapter,
} from "@/lib/speech/recognition";
import {
  canCapturePcm,
  isSilent,
  startPcmCapture,
  type PcmCapture,
} from "@/lib/speech/pcm";
import {
  expectedTonesForTarget,
  matchSpeech,
  type RecognitionMatchResult,
} from "@/lib/speech/match";
import {
  analyzeSpeechPitch,
  type PitchAnalysisResult,
  type ToneShapeMatch,
} from "@/lib/speech/pitch";
import { cn } from "cn";

const PRIVACY_STORAGE_KEY = "speaking-privacy-acknowledged";
const emptySubscribe = () => () => {};

export type SpeakingOutcome = {
  match: RecognitionMatchResult;
  pitch: PitchAnalysisResult;
  passed: boolean;
  selfRating?: "knew" | "practice";
};

export type SpeakingStepDeps = {
  createRecognition?: typeof createSpeechRecognition;
  startPcmCapture?: typeof startPcmCapture;
  canCapturePcm?: typeof canCapturePcm;
};

export type SpeakingStepProps = {
  targetHanzi: string;
  targetPinyin?: string | null;
  meaning?: string | null;
  lexicon?: PinyinLexicon;
  showPrompt?: boolean;
  hideTargetPinyin?: boolean;
  locked?: boolean;
  showSelfRating?: boolean;
  onResult?: (outcome: SpeakingOutcome) => void;
  onContinue?: (outcome: SpeakingOutcome) => void;
  continueLabel?: string;
  onSkip?: () => void;
  skipLabel?: string;
  onListen?: () => void;
  listenDisabled?: boolean;
  listenActive?: boolean;
  deps?: SpeakingStepDeps;
  className?: string;
};

const TONE_NAMES: Record<Tone, string> = {
  1: "1st",
  2: "2nd",
  3: "3rd",
  4: "4th",
  5: "neutral",
};

const SHAPE_LABELS: Record<ToneShapeMatch, string> = {
  match: "Matches tone",
  close: "Close contour",
  mismatch: "Different contour",
  unvoiced: "Unvoiced",
};

function readPrivacySeen(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(PRIVACY_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function writePrivacySeen() {
  try {
    if (typeof localStorage !== "undefined") localStorage.setItem(PRIVACY_STORAGE_KEY, "1");
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
}

function permissionErrorMessage(error: unknown): string | null {
  const name =
    error !== null && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name)
      : "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError" || name === "SecurityError") {
    return "Microphone access was blocked. Allow microphone permission in your browser settings, or skip speaking.";
  }
  if (name === "NotFoundError" || name === "DevicesNotFoundError") {
    return "No microphone was found on this device. You can skip speaking.";
  }
  return null;
}

function emptyPitchResult(expectedTones: Tone[], reason: string): PitchAnalysisResult {
  return {
    signal: "pitch",
    label: "Tone pitch contour",
    status: "no-pitch",
    reason,
    score: null,
    passed: false,
    expectedTones,
    syllables: [],
    track: {
      sampleRate: 16_000,
      hopSamples: 160,
      frames: [],
      voicedCount: 0,
      medianHz: null,
      lowHz: null,
      highHz: null,
    },
  };
}

export function SpeakingStep(props: SpeakingStepProps) {
  return <SpeakingStepBody key={`${props.targetHanzi}\0${props.targetPinyin ?? ""}`} {...props} />;
}

function SpeakingStepBody({
  targetHanzi,
  targetPinyin,
  meaning,
  lexicon,
  showPrompt = true,
  hideTargetPinyin = false,
  locked = false,
  showSelfRating = true,
  onResult,
  onContinue,
  continueLabel,
  onSkip,
  skipLabel,
  onListen,
  listenDisabled,
  listenActive,
  deps,
  className,
}: SpeakingStepProps) {
  const t = useT();
  const listenId = useId();
  const speech = usePronunciation();
  const createRec = deps?.createRecognition ?? createSpeechRecognition;
  const capturePcm = deps?.startPcmCapture ?? startPcmCapture;
  const checkPcm = deps?.canCapturePcm ?? canCapturePcm;

  const storedPrivacySeen = useSyncExternalStore(emptySubscribe, readPrivacySeen, () => true);
  const [privacyDismissed, setPrivacyDismissed] = useState(false);
  const privacySeen = storedPrivacySeen || privacyDismissed;
  const [recState, setRecState] = useState<RecognitionState>({
    status: "idle",
    message: "",
    transcript: "",
    canInstall: false,
    canCheck: true,
  });
  const [recordingActive, setRecordingActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [noSpeechText, setNoSpeechText] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SpeakingOutcome | null>(null);
  const [selfRating, setSelfRating] = useState<"knew" | "practice" | undefined>(undefined);

  const adapterRef = useRef<SpeechRecognitionAdapter | null>(null);
  const pcmRef = useRef<PcmCapture | null>(null);
  const recStateRef = useRef(recState);
  const waitRecRef = useRef<((state: RecognitionState) => void) | null>(null);
  const sessionActiveRef = useRef(false);

  useEffect(() => {
    const adapter = createRec((nextState) => {
      recStateRef.current = nextState;
      setRecState(nextState);
      if (waitRecRef.current && (nextState.status === "result" || nextState.status === "error" || nextState.status === "ready")) {
        const resolve = waitRecRef.current;
        waitRecRef.current = null;
        resolve(nextState);
      }
    });
    adapterRef.current = adapter;
    return () => {
      pcmRef.current?.cancel();
      pcmRef.current = null;
      adapter.dispose();
      adapterRef.current = null;
      waitRecRef.current = null;
      sessionActiveRef.current = false;
    };
  }, [createRec]);

  // Auto-finish capture when recognition produces a result or error while recording.
  useEffect(() => {
    if (!recordingActive || !sessionActiveRef.current) return;
    if (recState.status === "result" || recState.status === "error") {
      void finishCapture(recState);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordingActive, recState.status, recState.transcript]);

  async function beginCapture() {
    if (recordingActive || sessionActiveRef.current) return;
    setErrorText(null);
    setNoSpeechText(null);
    setOutcome(null);
    setSelfRating(undefined);

    if (!checkPcm()) {
      setErrorText(t("Microphone recording is not available in this browser."));
      return;
    }

    let pcm: PcmCapture;
    try {
      pcm = await capturePcm(20_000);
    } catch (error) {
      const blocked = permissionErrorMessage(error);
      setErrorText(
        blocked ? t(blocked) : t("Could not access the microphone. Check your device settings or skip speaking."),
      );
      return;
    }

    pcmRef.current = pcm;
    sessionActiveRef.current = true;
    setRecordingActive(true);

    try {
      adapterRef.current?.start();
    } catch {
      pcm.cancel();
      pcmRef.current = null;
      sessionActiveRef.current = false;
      setRecordingActive(false);
      setErrorText(t("Speech recognition could not start. Try again or skip speaking."));
    }
  }

  async function finishCapture(resolvedRec?: RecognitionState) {
    if (!sessionActiveRef.current) return;
    sessionActiveRef.current = false;
    setRecordingActive(false);
    setAnalyzing(true);

    const pcm = pcmRef.current;
    pcmRef.current = null;

    let samples: Float32Array = new Float32Array(0);
    if (pcm) {
      try {
        const recorded = await pcm.stop();
        samples = recorded.samples;
      } catch {
        samples = new Float32Array(0);
      }
    }

    let finalRec = resolvedRec ?? recStateRef.current;
    if (!resolvedRec && finalRec.status === "recording") {
      adapterRef.current?.stop();
      finalRec = await new Promise<RecognitionState>((resolve) => {
        const timer = setTimeout(() => {
          waitRecRef.current = null;
          resolve(recStateRef.current);
        }, 1200);
        waitRecRef.current = (state) => {
          clearTimeout(timer);
          resolve(state);
        };
      });
    }

    setAnalyzing(false);

    if (finalRec.status === "error") {
      if (finalRec.message.toLowerCase().includes("blocked")) {
        setErrorText(t(finalRec.message));
        return;
      }
      if (finalRec.message.toLowerCase().includes("no speech")) {
        setNoSpeechText(t("No speech was heard. Speak closer to the microphone and try again, or skip speaking."));
        return;
      }
      setErrorText(t(finalRec.message));
      return;
    }

    const transcript = finalRec.transcript.trim();
    const silentAudio = isSilent(samples);
    if (!transcript && silentAudio) {
      setNoSpeechText(t("No speech was heard. Speak closer to the microphone and try again, or skip speaking."));
      return;
    }

    const match = matchSpeech({
      targetHanzi,
      targetPinyin,
      transcript,
      lexicon,
    });

    const tones = expectedTonesForTarget(targetHanzi, targetPinyin, lexicon);
    const pitch = tones
      ? analyzeSpeechPitch(samples, tones)
      : emptyPitchResult([], "No tone pattern is available for this item.");

    const passed = match.passed && (pitch.status === "no-pitch" || pitch.passed);
    const nextOutcome: SpeakingOutcome = { match, pitch, passed };
    setOutcome(nextOutcome);
    onResult?.(nextOutcome);
  }

  async function handleRecordTap() {
    if (recordingActive) {
      await finishCapture();
      return;
    }
    writePrivacySeen();
    setPrivacyDismissed(true);
    setErrorText(null);
    setNoSpeechText(null);

    const status = recStateRef.current.status;
    if (status === "idle" || (status === "error" && recStateRef.current.canCheck)) {
      setAnalyzing(true);
      try {
        await adapterRef.current?.check();
      } finally {
        setAnalyzing(false);
      }
      const nextStatus = recStateRef.current.status;
      if (nextStatus === "ready" || nextStatus === "result") {
        await beginCapture();
      }
      return;
    }
    if (status === "ready" || status === "result") {
      await beginCapture();
      return;
    }
  }

  function handleListenTap() {
    if (onListen) {
      onListen();
      return;
    }
    speech?.speak(`speaking:${listenId}`, targetHanzi);
  }

  function handleSelfRate(rating: "knew" | "practice") {
    setSelfRating(rating);
    if (outcome) {
      const updated = { ...outcome, selfRating: rating };
      setOutcome(updated);
    }
  }

  const speakingPlayback = onListen ? Boolean(listenActive) : speech?.state.active === `speaking:${listenId}`;
  const playbackAvailable = onListen ? !listenDisabled : Boolean(speech?.state.available);
  const packMissing = recState.status === "language_pack_missing";
  const packBusy = recState.status === "downloading" || recState.status === "installing" || recState.status === "checking";
  const unsupported = recState.status === "unsupported";

  if (locked && !outcome) return null;

  return (
    <section
      className={cn("grid gap-4 rounded-(--radius) border border-rule bg-card p-4 sm:p-5", className)}
      aria-label={t("Speaking practice")}
    >
      {showPrompt ? (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1 min-w-0">
            <p className="text-(length:--type-review) font-[450] leading-[1.25] tracking-[0.04em] text-foreground" lang="zh-Hans">
              {targetHanzi}
            </p>
            {targetPinyin && !hideTargetPinyin ? (
              <p className="pinyin text-(length:--type-subheading)">
                <PinyinText>{targetPinyin}</PinyinText>
              </p>
            ) : null}
            {meaning ? <p className="small muted">{meaning}</p> : null}
          </div>

          <Button
            variant={speakingPlayback ? "default" : "secondary"}
            className="min-h-11 shrink-0"
            disabled={!playbackAvailable}
            aria-pressed={speakingPlayback}
            onClick={handleListenTap}
          >
            {speakingPlayback ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
            <span>{speakingPlayback ? t("Stop listening") : t("Listen")}</span>
          </Button>
        </div>
      ) : null}

      {!locked && !privacySeen ? (
        <StudyAlert variant="info">
          <T>Audio is processed on this device and never uploaded or stored.</T>
        </StudyAlert>
      ) : !locked ? (
        <p className="small muted">
          <T>On-device only · nothing recorded leaves this device.</T>
        </p>
      ) : null}

      {!locked && (packMissing || packBusy) ? (
        <StudyAlert variant="warning">
          <div className="grid gap-2.5">
            <p>{t(recState.message)}</p>
            {recState.canInstall ? (
              <div>
                <Button
                  variant="secondary"
                  className="min-h-11"
                  onClick={() => void adapterRef.current?.install()}
                >
                  <DownloadIcon aria-hidden="true" />
                  <T>Install Mandarin voice pack</T>
                </Button>
              </div>
            ) : (
              <div>
                <Button
                  variant="secondary"
                  className="min-h-11"
                  disabled={recState.status === "checking"}
                  onClick={() => void adapterRef.current?.check()}
                >
                  <RestartIcon aria-hidden="true" />
                  <T>Recheck recognition</T>
                </Button>
              </div>
            )}
          </div>
        </StudyAlert>
      ) : null}

      {!locked && unsupported ? (
        <StudyAlert variant="warning">
          <p>{t(recState.message)}</p>
        </StudyAlert>
      ) : null}

      {!locked && errorText ? (
        <StudyAlert variant="error">
          <p>{errorText}</p>
        </StudyAlert>
      ) : null}

      {!locked && noSpeechText ? (
        <StudyAlert variant="warning">
          <p>{noSpeechText}</p>
        </StudyAlert>
      ) : null}

      {!locked ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {!showPrompt ? (
            <Button
              variant={speakingPlayback ? "default" : "secondary"}
              className="min-h-11"
              disabled={!playbackAvailable}
              aria-pressed={speakingPlayback}
              onClick={handleListenTap}
            >
              {speakingPlayback ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
              <span>{speakingPlayback ? t("Stop listening") : t("Listen")}</span>
            </Button>
          ) : null}
          <Button
            variant={recordingActive ? "destructive" : "default"}
            className="min-h-11 flex-1"
            disabled={unsupported || packMissing || packBusy || analyzing}
            aria-pressed={recordingActive}
            onClick={() => void handleRecordTap()}
          >
            {recordingActive ? <StopIcon aria-hidden="true" /> : <MicIcon aria-hidden="true" />}
            <span>
              {recordingActive
                ? t("Stop recording")
                : analyzing
                  ? t("Checking speech…")
                  : outcome
                    ? t("Retry speaking")
                    : t("Record")}
            </span>
          </Button>

          {onSkip ? (
            <Button variant="ghost" className="min-h-11" onClick={onSkip}>
              <SkipIcon aria-hidden="true" />
              <span>{skipLabel ?? t("Skip speaking")}</span>
            </Button>
          ) : null}
        </div>
      ) : null}

      {recordingActive ? (
        <p className="small text-primary font-semibold" role="status" aria-live="polite">
          <T>Recording… speak clearly into your microphone.</T>
        </p>
      ) : null}

      {outcome ? (
        <div className="grid gap-3 border-t border-border pt-3" aria-live="polite">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-foreground">
              {outcome.passed ? t("Practice check passed") : t("Keep practicing")}
            </p>
            {outcome.passed ? <Seal /> : null}
          </div>

          <div className="grid gap-2 rounded-(--radius-control) border border-border bg-muted/40 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-(length:--type-label) font-semibold text-foreground">
                <T>What the recognizer heard</T>
              </h3>
              <span className="small tabular-nums font-semibold">
                <T
                  params={{
                    score: outcome.match.score,
                    matched: outcome.match.matchedCount,
                    total: outcome.match.totalCount,
                  }}
                >
                  {"{score}% · {matched} of {total} syllables heard"}
                </T>
              </span>
            </div>
            <p className="small muted">
              {outcome.match.transcript ? (
                <T params={{ transcript: outcome.match.transcript }}>{"Heard: {transcript}"}</T>
              ) : (
                <T>No words were transcribed.</T>
              )}
            </p>
            <ul className="grid gap-1.5 list-none m-0 p-0">
              {outcome.match.syllables.map((syllable) => (
                <li
                  key={syllable.index}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius-control) bg-card px-2.5 py-1.5 border border-border text-(length:--type-label)"
                >
                  <span className="flex items-baseline gap-2">
                    {syllable.targetHanzi ? (
                      <span lang="zh-Hans" className="font-medium">
                        {syllable.targetHanzi}
                      </span>
                    ) : null}
                    <span className="pinyin">
                      <PinyinText>{syllable.targetPinyin}</PinyinText>
                    </span>
                  </span>
                  <span className="small font-medium">
                    {syllable.status === "heard" ? (
                      syllable.toneMismatch && syllable.heardPinyin ? (
                        <T params={{ heard: syllable.heardPinyin }}>
                          {"Heard (text tone: {heard})"}
                        </T>
                      ) : (
                        <T>Heard</T>
                      )
                    ) : syllable.status === "substituted" ? (
                      <T params={{ heard: syllable.heardText ?? syllable.heardPinyin ?? "" }}>
                        {"Substituted ({heard})"}
                      </T>
                    ) : (
                      <T>Missed</T>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="grid gap-2 rounded-(--radius-control) border border-border bg-muted/40 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-(length:--type-label) font-semibold text-foreground">
                <T>Tone pitch contour</T>
              </h3>
              {outcome.pitch.status === "scored" ? (
                <span className="small tabular-nums font-semibold">
                  <T params={{ score: outcome.pitch.score }}>{"{score}%"}</T>
                </span>
              ) : (
                <span className="small muted">
                  <T>Unavailable</T>
                </span>
              )}
            </div>
            {outcome.pitch.status === "no-pitch" ? (
              <p className="small muted">
                <T>No usable pitch signal was detected in the recording.</T>
              </p>
            ) : (
              <ul className="grid gap-1.5 list-none m-0 p-0">
                {outcome.pitch.syllables.map((syl) => (
                  <li
                    key={syl.index}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius-control) bg-card px-2.5 py-1.5 border border-border text-(length:--type-label)"
                  >
                    <span>
                      <T
                        params={{
                          number: syl.index + 1,
                          expected: t(TONE_NAMES[syl.expectedTone]),
                        }}
                      >
                        {"Syllable {number}: expected {expected}"}
                      </T>
                    </span>
                    <span className="small font-medium">
                      {syl.sandhiApplied ? (
                        <T>Match (tone sandhi)</T>
                      ) : syl.detectedTone ? (
                        <T
                          params={{
                            detected: t(TONE_NAMES[syl.detectedTone]),
                            result: t(SHAPE_LABELS[syl.shapeMatch]),
                          }}
                        >
                          {"Detected {detected} · {result}"}
                        </T>
                      ) : (
                        t(SHAPE_LABELS[syl.shapeMatch])
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {showSelfRating ? (
            <div className="grid gap-2">
              <p className="small muted">
                <T>Practice feedback only. How did your attempt feel?</T>
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={selfRating === "practice" ? "default" : "secondary"}
                  className="min-h-11"
                  aria-pressed={selfRating === "practice"}
                  onClick={() => handleSelfRate("practice")}
                >
                  <RestartIcon aria-hidden="true" />
                  <T>Keep practicing</T>
                </Button>
                <Button
                  variant={selfRating === "knew" ? "default" : "secondary"}
                  className="min-h-11"
                  aria-pressed={selfRating === "knew"}
                  onClick={() => handleSelfRate("knew")}
                >
                  <CheckIcon aria-hidden="true" />
                  <T>I said it well</T>
                </Button>
              </div>
            </div>
          ) : null}

          {onContinue ? (
            <Button className="min-h-11 w-full" onClick={() => onContinue({ ...outcome, selfRating })}>
              <span>{continueLabel ?? t("Continue")}</span>
              <ArrowRightIcon aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
