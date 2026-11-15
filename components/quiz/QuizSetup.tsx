"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckIcon, DiceIcon, PlayIcon } from "@/components/icons";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { ModeArt } from "./QuizArt";
import { db } from "@/lib/storage/db.client";
import { readPreference, savePreference } from "@/lib/storage/preferences";
import { quizHref } from "@/lib/quiz/deck";
import { createDeviceSpeech } from "@/lib/express/speech";
import { readVoiceSettings } from "@/lib/express/voice-settings";
import { checkSpeechCapability } from "@/lib/speech/availability";
import { chapterLabel, difficultyHints, difficultyLabels, lengthLabels, modeDescriptions, modeLabels, needsSpeech, needsVoice, newSeed } from "@/lib/quiz/labels";
import { basePointsByDifficulty } from "@/lib/quiz/game";
import {
  defaultDifficulty,
  difficultyOf,
  quizDifficulties,
  quizLengths,
  quizLives,
  quizModes,
  selectionCounts,
  type QuizChapterSummary,
  type QuizConfig,
  type QuizMode,
} from "@/lib/quiz/types";
import { cn } from "cn";
import { quizTokensClass } from "./quiz-classes";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const panelQuizResumeClass =
  "flex gap-y-3 gap-x-5 bg-card rounded-(--radius) p-6 mb-6.5 flex-wrap items-center justify-between border border-selected-border";

const quizChapterCheckClass =
  "flex-none text-gold opacity-0 [transform:scale(0.5)_rotate(-20deg)] [transition:opacity_var(--motion-feedback)_var(--motion-ease-out),_transform_var(--motion-glide)_var(--quiz-ease-spring)]";

const quizChapterNoQuizNumberClass =
  "tabular-nums text-(length:--type-micro) font-semibold tracking-[0.02em] text-muted-foreground";

const quizChapterTitleClass =
  "font-[450] text-(length:--type-subheading) tracking-[0.02em] [overflow-wrap:anywhere] leading-[1.35]";

const quizChaptersClass =
  "grid [grid-template-columns:repeat(auto-fill,_minmax(min(100%,_168px),_1fr))] gap-2 mt-4";

const quizModeClass =
  "grid [grid-template-rows:auto_auto_1fr_auto] justify-items-start [align-content:start] gap-1 min-h-0 h-full pt-2.5 pb-3.5 px-2.5 border border-border rounded-(--radius) bg-card text-foreground text-left whitespace-normal";

const quizModeCopyClass = "font-normal text-(length:--type-label) text-muted-foreground leading-[1.45] px-1";

const quizModeMetaClass =
  "mt-1.5 px-1 text-(length:--type-micro) font-semibold text-muted-foreground tabular-nums";

const quizModeWindowClass = "block w-full mb-1.5 rounded-(--radius-control) bg-(color:--quiz-night) overflow-hidden";

const quizModesClass =
  "grid [grid-template-columns:repeat(2,_minmax(0,_1fr))] gap-3 min-[640px]:[grid-template-columns:repeat(4,_minmax(0,_1fr))]";

const quizSetupClass = cn(quizTokensClass, "max-w-225");

const sectionHeadingQuizChapterHeadingClass =
  "flex flex-wrap justify-between items-center gap-3 mt-7.5 mb-1.5 mx-0 mb-2";

type Setup = {
  mode: QuizMode;
  difficulty: QuizConfig["difficulty"];
  scope: "chapters" | "all";
  chapters: number[];
  length: QuizConfig["length"];
  lives: QuizConfig["lives"];
};

/** Whether this device has a local Mandarin voice for Listen and pick. */
function useMandarinVoice() {
  const [status, setStatus] = useState<"checking" | "ready" | "missing">("checking");
  useEffect(() => {
    const speech = createDeviceSpeech(
      "speechSynthesis" in window ? window.speechSynthesis : undefined,
      (value) => new SpeechSynthesisUtterance(value),
      (state) => setStatus(state.status === "loading_voices" ? "checking" : state.available ? "ready" : "missing"),
      readVoiceSettings,
    );
    return speech.dispose;
  }, []);
  return status;
}

const emptySubscribe = () => () => {};

function readSpeechSnapshot(): string {
  const cap = checkSpeechCapability();
  return cap.available ? "ready:" : `missing:${cap.reason ?? ""}`;
}

/** Passive capability check for Say it (microphone + on-device speech recognition). */
function useSpeechSupport() {
  const snapshot = useSyncExternalStore(emptySubscribe, readSpeechSnapshot, () => "checking:");
  return useMemo(() => {
    const colon = snapshot.indexOf(":");
    const status = snapshot.slice(0, colon) as "checking" | "ready" | "missing";
    const rawReason = snapshot.slice(colon + 1);
    return { status, reason: rawReason || null };
  }, [snapshot]);
}

export function QuizSetup({ chapters }: { chapters: QuizChapterSummary[] }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const mounted = useMemo(() => chapters.map((chapter) => chapter.lessonNumber), [chapters]);
  const [setup, setSetup] = useState<Setup>({
    mode: "choice",
    difficulty: defaultDifficulty,
    scope: "chapters",
    chapters: mounted.slice(0, 1),
    length: 10,
    lives: 5,
  });
  const [starting, setStarting] = useState(false);
  const voice = useMandarinVoice();
  const speechSupport = useSpeechSupport();

  // Restore the last setup used on this device; ignore anything stale.
  useEffect(() => {
    readPreference("quiz-setup")
      .then((saved) => {
        if (typeof saved !== "string") return;
        const value = JSON.parse(saved) as Partial<Setup>;
        setSetup((current) => ({
          mode: quizModes.find((mode) => mode === value.mode) ?? current.mode,
          difficulty: quizDifficulties.find((level) => level === value.difficulty) ?? current.difficulty,
          scope: value.scope === "all" ? "all" : "chapters",
          chapters:
            Array.isArray(value.chapters) &&
            value.chapters.every((chapter) => mounted.includes(chapter)) &&
            value.chapters.length
              ? value.chapters
              : current.chapters,
          length: quizLengths.find((length) => length === value.length) ?? current.length,
          lives: quizLives.find((lives) => lives === value.lives) ?? current.lives,
        }));
      })
      .catch(() => undefined);
  }, [mounted]);

  const session = useLiveQuery(async () => {
    try {
      return (await db.quizSessions.get("current")) ?? null;
    } catch {
      return null;
    }
  }, []);
  const results = useLiveQuery(async () => {
    try {
      return await db.quizResults.orderBy("finishedAt").reverse().toArray();
    } catch {
      return null;
    }
  }, []);
  const bests = useMemo(() => {
    const top: Partial<Record<QuizMode, number>> = {};
    for (const result of results ?? [])
      if (difficultyOf(result) === setup.difficulty)
        top[result.mode] = Math.max(top[result.mode] ?? 0, result.score);
    return top;
  }, [results, setup.difficulty]);

  const selected = setup.scope === "all" ? mounted : setup.chapters;
  const counts = selectionCounts(chapters.filter((chapter) => selected.includes(chapter.lessonNumber)));
  const available = counts[setup.mode];
  const voiceless = needsVoice(setup.mode) && voice !== "ready";
  const speechless = needsSpeech(setup.mode) && speechSupport.status !== "ready";
  const update = (patch: Partial<Setup>) => setSetup((current) => ({ ...current, ...patch }));
  function toggleChapter(lesson: number) {
    update({
      chapters: setup.chapters.includes(lesson)
        ? setup.chapters.filter((chapter) => chapter !== lesson)
        : [...setup.chapters, lesson].sort((a, b) => a - b),
    });
  }
  function surprise() {
    const pool = [...mounted];
    const picked: number[] = [];
    while (picked.length < Math.min(3, pool.length))
      picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    update({ scope: "chapters", chapters: picked.sort((a, b) => a - b) });
  }
  function start() {
    if (!selected.length || !available || voiceless || speechless) return;
    setStarting(true);
    void savePreference("quiz-setup", JSON.stringify(setup)).catch(() => undefined);
    router.push(
      quizHref({
        mode: setup.mode,
        difficulty: setup.difficulty,
        chapters: setup.scope === "all" ? "all" : setup.chapters,
        length: setup.length,
        lives: setup.lives,
        seed: newSeed(),
      }),
    );
  }

  const savedState = session?.state;
  const savedMode = savedState
    ? (new URLSearchParams(savedState.key.split("?")[1]).get("mode") as QuizMode | null)
    : null;
  return (
    <div className={cn(quizSetupClass, "quiz-setup")}>
      <div className="mb-2 page-intro">
        <h1><T>Quiz</T></h1>
        <p>
          <T>Test the words and sentences from your chapters. Each miss puts out a lantern; keep one lit to finish.</T>
        </p>
      </div>

      {savedState && savedState.phase !== "finished" && savedMode ? (
        <section className={cn(panelQuizResumeClass, "quiz-resume")} aria-labelledby="quiz-resume-title">
          <div>
            <h2 id="quiz-resume-title"><T>Continue your quiz</T></h2>
            <p className="small muted">
              <T params={{ mode: t(modeLabels[savedMode]), number: savedState.index + 1, total: savedState.order.length, lives: savedState.lives }}>{savedState.lives === 1 ? "{mode} · question {number} of {total} · {lives} lantern lit" : "{mode} · question {number} of {total} · {lives} lanterns lit"}</T>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 study-inline-actions">
            <Button asChild>
              <Link href={savedState.key}>
                <T>Continue</T>
                <Icon name="arrow" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              onClick={() => void db.quizSessions.delete("current").catch(() => undefined)}
            >
              <T>Discard</T>
            </Button>
          </div>
        </section>
      ) : null}

      <section aria-labelledby="quiz-mode-title" className="mb-3!">
        <h2 id="quiz-mode-title"><T>Game</T></h2>
        <div className={cn(quizModesClass, "quiz-modes")} role="group" aria-label={t("Game")}>
          {quizModes.map((mode) => (
            <Button
              key={mode}
              variant="secondary"
              className={cn(quizModeClass, "quiz-mode")}
              aria-pressed={setup.mode === mode}
              onClick={() => update({ mode })}
            >
              <span className={cn(quizModeWindowClass, "quiz-mode-window")}>
                <ModeArt mode={mode} />
              </span>
              <span className="font-[650] text-(length:--type-subheading) px-1 text-primary quiz-mode-name">
                {t(modeLabels[mode])}
              </span>
              <span className={cn(quizModeCopyClass, "quiz-mode-copy")}>{t(modeDescriptions[mode])}</span>
              <span
                className={cn(quizModeMetaClass, "quiz-mode-meta")}
                data-warning={
                  (needsVoice(mode) && voice === "missing") ||
                  (needsSpeech(mode) && speechSupport.status === "missing") ||
                  undefined
                }
              >
                {needsVoice(mode) && voice === "missing"
                  ? t("Needs a Mandarin voice")
                  : needsSpeech(mode) && speechSupport.status === "missing"
                    ? t("Needs mic and speech recognition")
                    : bests[mode]
                      ? t("Best {score}", { score: bests[mode]!.toLocaleString("en") })
                      : t("No runs yet")}
              </span>
            </Button>
          ))}
        </div>
      </section>

      <section aria-labelledby="quiz-chapters-title" className="mb-0!">
        <details className="border-y border-y-border">
          <summary className="min-h-11 py-2.5 cursor-pointer list-item font-semibold text-primary">
            <span id="quiz-chapters-title"><T>Choose chapters</T></span>
            <span className="muted font-normal">
              {" · "}
              {selected.length
                ? chapterLabel(selected, setup.scope === "all", t)
                : t("None selected")}
            </span>
          </summary>
          <div className="pt-2 pb-4">
            <div className={cn(sectionHeadingQuizChapterHeadingClass, "mt-0! mb-3! section-heading quiz-chapter-heading")}>
              <SlidingGroup segmented className="quiz-segmented" role="group" aria-label={t("Chapter scope")}>
                <Button
                  variant="secondary"
                  aria-pressed={setup.scope === "chapters"}
                  onClick={() => update({ scope: "chapters" })}
                >
                  <T>Choose chapters</T>
                </Button>
                <Button
                  variant="secondary"
                  aria-pressed={setup.scope === "all"}
                  onClick={() => update({ scope: "all" })}
                >
                  <T>All, shuffled</T>
                </Button>
              </SlidingGroup>
              <Button variant="ghost" onClick={surprise}>
                <DiceIcon aria-hidden="true" />
                <T>Surprise me</T>
              </Button>
            </div>
            {setup.scope === "chapters" ? (
              <>
                <div
                  className={cn(quizChaptersClass, "quiz-chapters")}
                  role="group"
                  aria-label={t("Chapters to include")}
                >
                  {chapters.map((chapter) => (
                    <Button
                      key={chapter.lessonNumber}
                      variant="secondary"
                      className="quiz-chapter"
                      aria-pressed={setup.chapters.includes(chapter.lessonNumber)}
                      onClick={() => toggleChapter(chapter.lessonNumber)}
                      aria-label={`${t("Chapter {number}", { number: chapter.lessonNumber })}: ${chapter.titleEn ?? chapter.titleZh}`}
                    >
                      <span className="grid gap-px min-w-0">
                        <span className={cn(quizChapterNoQuizNumberClass, "quiz-chapter-no quiz-number")}>
                          <T>Chapter</T> {chapter.lessonNumber}
                        </span>
                        <span className={quizChapterTitleClass} lang="zh-Hans">
                          {chapter.titleZh}
                        </span>
                      </span>
                      <CheckIcon className={cn(quizChapterCheckClass, "quiz-chapter-check")} aria-hidden="true" />
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2.5 mt-2 study-inline-actions">
                  <Button variant="ghost" onClick={() => update({ chapters: [...mounted] })}>
                    <T>Select all</T>
                  </Button>
                  <Button
                    variant="ghost"
                    onClick={() => update({ chapters: [] })}
                    disabled={!setup.chapters.length}
                  >
                    <T>Clear</T>
                  </Button>
                </div>
              </>
            ) : (
              <p className="mt-3.5 text-muted-foreground">
                <T params={{ count: mounted.length }}>{"Questions are drawn from all {count} chapters in random order."}</T>
              </p>
            )}
          </div>
        </details>
      </section>

      <section aria-labelledby="quiz-options-title" className="mb-3.5!">
        <details className="border-b border-b-border">
          <summary className="min-h-11 py-2.5 cursor-pointer list-item font-semibold text-primary">
            <span id="quiz-options-title"><T>Options</T></span>
            <span className="muted font-normal">
              {" · "}
              {t(difficultyLabels[setup.difficulty])}
              {" · "}
              {setup.length} {t(lengthLabels[setup.mode]).toLowerCase()}
              {" · "}
              {setup.lives === 5 ? t("5 lanterns, relaxed") : t("3 lanterns, strict")}
            </span>
          </summary>
          <div className="grid gap-5 pt-2 pb-4">
            <div>
              <h3 id="quiz-difficulty-title" className="text-(length:--type-label) font-semibold mb-2">
                <T>Difficulty</T>
              </h3>
              <SlidingGroup segmented className="quiz-segmented" role="group" aria-labelledby="quiz-difficulty-title">
                {quizDifficulties.map((level) => (
                  <Button
                    key={level}
                    variant="secondary"
                    aria-pressed={setup.difficulty === level}
                    onClick={() => update({ difficulty: level })}
                  >
                    {t(difficultyLabels[level])}
                  </Button>
                ))}
              </SlidingGroup>
              <p className="mt-2 mb-0 small muted">
                {t(difficultyHints[setup.difficulty], { points: basePointsByDifficulty[setup.difficulty] })}
              </p>
            </div>
            <div className="flex flex-wrap gap-y-3 gap-x-10">
              <div>
                <h3 id="quiz-length-title" className="text-(length:--type-label) font-semibold mb-2">
                  {t(lengthLabels[setup.mode])}
                </h3>
                <SlidingGroup segmented className="quiz-segmented" role="group" aria-labelledby="quiz-length-title">
                  {quizLengths.map((length) => (
                    <Button
                      key={length}
                      variant="secondary"
                      aria-pressed={setup.length === length}
                      onClick={() => update({ length })}
                    >
                      {length}
                    </Button>
                  ))}
                </SlidingGroup>
              </div>
              <div>
                <h3 id="quiz-lives-title" className="text-(length:--type-label) font-semibold mb-2">
                  <T>Lanterns</T>
                </h3>
                <SlidingGroup segmented className="quiz-segmented" role="group" aria-labelledby="quiz-lives-title">
                  {quizLives.map((lives) => (
                    <Button
                      key={lives}
                      variant="secondary"
                      aria-pressed={setup.lives === lives}
                      onClick={() => update({ lives })}
                    >
                      {lives === 5 ? t("5, relaxed") : t("3, strict")}
                    </Button>
                  ))}
                </SlidingGroup>
              </div>
            </div>
          </div>
        </details>
      </section>

      <NightPanel as="div" className="py-4 px-5 mb-6 quiz-start">
        <p className="small" role="status">
          {needsVoice(setup.mode) && voice === "checking"
            ? t("Checking for a Mandarin voice on this device…")
            : voiceless
              ? t("{mode} needs a local Mandarin voice. Install or enable one in your device settings, then reload this page.", { mode: t(modeLabels[setup.mode]) })
              : needsSpeech(setup.mode) && speechSupport.status === "checking"
                ? t("Checking microphone and speech recognition support…")
                : speechless
                  ? t(speechSupport.reason ?? "Microphone recording and on-device speech recognition are not available in this browser.")
                  : !selected.length
                    ? t("Choose at least one chapter.")
                    : !available
                      ? t("{chapters} has no {mode} questions yet.", { chapters: chapterLabel(selected, setup.scope === "all", t), mode: t(modeLabels[setup.mode]) })
                      : available < setup.length
                        ? t("{chapters} has {count} questions for this game, so the quiz will use all {count}.", { chapters: chapterLabel(selected, setup.scope === "all", t), count: available })
                        : t("{mode} · {chapters} · {length} questions from {count} available", { mode: t(modeLabels[setup.mode]), chapters: chapterLabel(selected, setup.scope === "all", t), length: setup.length, count: available })}
        </p>
        <Button
          data-tone="gold"
          className="w-full button-block quiz-start-button"
          disabled={!selected.length || !available || voiceless || speechless || starting}
          onClick={start}
        >
          <PlayIcon aria-hidden="true" />
          {starting ? t("Starting…") : t("Start quiz")}
        </Button>
        <details className="mt-2">
          <summary className="min-h-11 py-2.5 cursor-pointer list-item small font-semibold text-(color:--quiz-on-night)">
            <T>How power-ups & boss rounds work</T>
          </summary>
          <p className="small">
            <T>Power-ups: 50/50 removes two wrong answers or extra tiles, Shield blocks one miss, Skip swaps a question. Every 5 in a row earns another or relights a lantern. The last question is a boss round worth double.</T>
          </p>
        </details>
      </NightPanel>

      {results === null ? (
        <StudyAlert variant="error"><T>Quiz history could not be read. Check browser storage.</T></StudyAlert>
      ) : null}
      {results?.length ? (
        <section aria-labelledby="quiz-history-title" className="quiz-history">
          <h2 id="quiz-history-title"><T>Recent runs</T></h2>
          <ul>
            {results.slice(0, 5).map((result) => (
              <li key={result.id}>
                <div>
                  <strong>
                    {t(modeLabels[result.mode])} · {t(difficultyLabels[difficultyOf(result)])}
                  </strong>
                  <span className="small muted">
                    {chapterLabel(
                      result.chapters,
                      result.chapters.length === mounted.length && mounted.length > 1,
                      t,
                    )}{" "}
                    ·{" "}
                    {new Date(result.finishedAt).toLocaleDateString(language, {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
                <div className="text-right justify-items-end quiz-history-score">
                  <span className="tabular-nums quiz-number">{result.score.toLocaleString("en")}</span>
                  <span className="small" data-outcome={result.outcome}>
                    {result.outcome === "cleared"
                      ? t("Cleared, {correct}/{answered}", { correct: result.correct, answered: result.answered })
                      : t("Out at {answered}/{length}", { answered: result.answered, length: result.length })}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
