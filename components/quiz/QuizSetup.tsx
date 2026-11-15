"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { DiceIcon, PlayIcon, StarIcon } from "@/components/icons";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Bubble } from "@/components/ui/bubble";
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
  type QuizResult,
} from "@/lib/quiz/types";
import { cn } from "cn";
import { quizTokensClass } from "./quiz-classes";
import { useLanguage } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const panelQuizResumeClass =
  "flex gap-y-3 gap-x-5 bg-card rounded-(--radius) p-6 mb-6.5 flex-wrap items-center justify-between";










const quizSetupClass = cn(quizTokensClass, "max-w-270");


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

  // The shelf marks each game's personal best across every difficulty.
  const bestRunIds = useMemo(() => {
    const top = new Map<QuizMode, QuizResult>();
    for (const result of results ?? []) {
      const current = top.get(result.mode);
      if (!current || result.score > current.score) top.set(result.mode, result);
    }
    return new Set([...top.values()].filter((result) => result.score > 0).map((result) => result.id));
  }, [results]);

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
  function chooseChapter(lesson: number) {
    if (setup.scope === "all") update({ scope: "chapters", chapters: [lesson] });
    else toggleChapter(lesson);
  }
  /** Loads a finished run's game and options into the loadout. */
  function playAgain(result: QuizResult) {
    const all = result.chapters.length === mounted.length && mounted.length > 1;
    const chaptersKnown = result.chapters.filter((chapter) => mounted.includes(chapter));
    setSetup((current) => ({
      mode: result.mode,
      difficulty: difficultyOf(result),
      scope: all ? "all" : "chapters",
      chapters: chaptersKnown.length ? chaptersKnown : current.chapters,
      length: quizLengths.find((length) => length === result.length) ?? current.length,
      lives: quizLives.find((lives) => lives === result.lives) ?? current.lives,
    }));
    document.getElementById("quiz-loadout")?.focus({ preventScroll: false });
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
  const blocked = !selected.length || !available || voiceless || speechless;
  const status =
    needsVoice(setup.mode) && voice === "checking"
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
                  : t("{mode} · {chapters} · {length} questions from {count} available", { mode: t(modeLabels[setup.mode]), chapters: chapterLabel(selected, setup.scope === "all", t), length: setup.length, count: available });
  const startLabel = starting ? t("Starting…") : t("Start quiz");
  return (
    <div className={cn(quizSetupClass, "quiz-setup")}>
      <div className="quiz-loadout-layout">
        <div className="quiz-setup-main min-w-0">
          <div className="mb-3 page-intro">
            <h1><T>Quiz</T></h1>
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

          <section aria-labelledby="quiz-mode-title" className="quiz-games">
            <h2 id="quiz-mode-title" className="sr-only"><T>Game</T></h2>
            <div className="quiz-modes" role="group" aria-label={t("Game")}>
              {quizModes.map((mode) => {
                const warning =
                  needsVoice(mode) && voice === "missing"
                    ? t("Needs a Mandarin voice")
                    : needsSpeech(mode) && speechSupport.status === "missing"
                      ? t("Needs mic and speech recognition")
                      : null;
                return (
                  <Button
                    key={mode}
                    variant="secondary"
                    className="quiz-mode"
                    aria-pressed={setup.mode === mode}
                    onClick={() => update({ mode })}
                    title={t(modeDescriptions[mode])}
                  >
                    <span className="quiz-mode-window">
                      <ModeArt mode={mode} />
                    </span>
                    <span className="quiz-mode-name">{t(modeLabels[mode])}</span>
                    {warning ? (
                      <span className="quiz-mode-meta" data-warning="">{warning}</span>
                    ) : bests[mode] ? (
                      <span className="quiz-mode-meta">{t("Best {score}", { score: bests[mode]!.toLocaleString("en") })}</span>
                    ) : null}
                  </Button>
                );
              })}
            </div>
          </section>

          {results === null ? (
            <StudyAlert variant="error"><T>Quiz history could not be read. Check browser storage.</T></StudyAlert>
          ) : null}
          {results?.length ? (
            <section aria-labelledby="quiz-history-title" className="quiz-history">
              <h2 id="quiz-history-title"><T>Recent runs</T></h2>
              <ul className="quiz-shelf">
                {results.slice(0, 8).map((result) => {
                  const best = bestRunIds.has(result.id);
                  const outcome =
                    result.outcome === "cleared"
                      ? t("Cleared, {correct}/{answered}", { correct: result.correct, answered: result.answered })
                      : t("Out at {answered}/{length}", { answered: result.answered, length: result.length });
                  const date = new Date(result.finishedAt).toLocaleDateString(language, { month: "short", day: "numeric" });
                  return (
                    <li key={result.id}>
                      <Button
                        type="button"
                        variant="ghost"
                        className="quiz-ticket"
                        data-best={best ? "" : undefined}
                        onClick={() => playAgain(result)}
                        aria-label={t("Play again: {mode}, {difficulty}, score {score}, {outcome}, {date}", {
                          mode: t(modeLabels[result.mode]),
                          difficulty: t(difficultyLabels[difficultyOf(result)]),
                          score: result.score.toLocaleString("en"),
                          outcome,
                          date,
                        })}
                      >
                        <span className="quiz-ticket-art" aria-hidden="true">
                          <ModeArt mode={result.mode} />
                        </span>
                        <span className="quiz-ticket-body" aria-hidden="true">
                          <span className="quiz-ticket-score quiz-number">
                            {result.score.toLocaleString("en")}
                            {best ? (
                              <span className="quiz-ticket-best">
                                <StarIcon size={14} />
                                <T>Best</T>
                              </span>
                            ) : null}
                          </span>
                          <span className="quiz-ticket-game">
                            {t(modeLabels[result.mode])} · {t(difficultyLabels[difficultyOf(result)])}
                          </span>
                          <span className="quiz-ticket-meta">
                            <span className="quiz-ticket-pip" data-outcome={result.outcome} />
                            <span data-outcome={result.outcome}>{outcome}</span>
                            <span>{date}</span>
                          </span>
                        </span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
        </div>

        <NightPanel as="section" id="quiz-loadout" tabIndex={-1} className="quiz-loadout" aria-labelledby="quiz-loadout-title">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="quiz-loadout-title" className="quiz-loadout-title">{t(modeLabels[setup.mode])}</h2>
              <p className="small muted m-0">{t(modeDescriptions[setup.mode])}</p>
            </div>
            <Bubble
              label={t("How power-ups & boss rounds work")}
              attribution={t("Power-ups")}
              align="end"
              side="bottom"
              className="quiz-help"
            >
              <p className="m-0">
                <T>Power-ups: 50/50 removes two wrong answers or extra tiles, Shield blocks one miss, Skip swaps a question. Every 5 in a row earns another or relights a lantern. The last question is a boss round worth double.</T>
              </p>
            </Bubble>
          </div>

          <div className="quiz-loadout-field" role="group" aria-labelledby="quiz-chapters-title">
            <div className="quiz-loadout-label-row">
              <span id="quiz-chapters-title" className="quiz-loadout-label"><T>Chapters</T></span>
              <span className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="quiz-loadout-link"
                  onClick={() => update({ scope: "chapters", chapters: [] })}
                  disabled={setup.scope === "chapters" && !setup.chapters.length}
                >
                  <T>Clear</T>
                </Button>
                <Button variant="ghost" size="icon" onClick={surprise} aria-label={t("Surprise me")} title={t("Surprise me")}>
                  <DiceIcon aria-hidden="true" />
                </Button>
              </span>
            </div>
            <div className="quiz-chips">
              <Button
                type="button"
                variant="ghost"
                className="quiz-chip quiz-chip-all"
                aria-pressed={setup.scope === "all"}
                onClick={() => update({ scope: setup.scope === "all" ? "chapters" : "all" })}
                title={t("Questions are drawn from all {count} chapters in random order.", { count: mounted.length })}
              >
                <T>All</T>
              </Button>
              {chapters.map((chapter) => {
                const name = `${t("Chapter {number}", { number: chapter.lessonNumber })}: ${chapter.titleEn ?? chapter.titleZh}`;
                return (
                  <Button
                    type="button"
                    variant="ghost"
                    key={chapter.lessonNumber}
                    className="quiz-chip quiz-chapter"
                    aria-pressed={setup.scope === "chapters" && setup.chapters.includes(chapter.lessonNumber)}
                    onClick={() => chooseChapter(chapter.lessonNumber)}
                    aria-label={name}
                    title={`${name} · ${chapter.titleZh}`}
                  >
                    {chapter.lessonNumber}
                  </Button>
                );
              })}
            </div>
          </div>

          <div className="quiz-loadout-row">
            <span id="quiz-difficulty-title" className="quiz-loadout-label"><T>Difficulty</T></span>
            <SlidingGroup segmented data-size="sm" className="quiz-segmented" role="group" aria-labelledby="quiz-difficulty-title">
              {quizDifficulties.map((level) => (
                <Button
                  key={level}
                  variant="secondary"
                  aria-pressed={setup.difficulty === level}
                  onClick={() => update({ difficulty: level })}
                  title={t(difficultyHints[level], { points: basePointsByDifficulty[level] })}
                >
                  {t(difficultyLabels[level])}
                </Button>
              ))}
            </SlidingGroup>
          </div>
          <div className="quiz-loadout-row">
            <span id="quiz-length-title" className="quiz-loadout-label">{t(lengthLabels[setup.mode])}</span>
            <SlidingGroup segmented data-size="sm" className="quiz-segmented" role="group" aria-labelledby="quiz-length-title">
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
          <div className="quiz-loadout-row">
            <span id="quiz-lives-title" className="quiz-loadout-label"><T>Lanterns</T></span>
            <SlidingGroup segmented data-size="sm" className="quiz-segmented" role="group" aria-labelledby="quiz-lives-title">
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

          <div className="quiz-start">
            <p className="small quiz-status" role="status">{status}</p>
            <Button
              data-tone="gold"
              className="w-full button-block quiz-start-button"
              disabled={blocked || starting}
              onClick={start}
            >
              <PlayIcon aria-hidden="true" />
              {startLabel}
            </Button>
          </div>
        </NightPanel>
      </div>

      {/* Phones: the summary and Start stay on screen above the navigation. */}
      <div className="quiz-start-bar">
        <p className="quiz-start-bar-summary" aria-hidden="true">{status}</p>
        <Button data-tone="gold" disabled={blocked || starting} onClick={start}>
          <PlayIcon aria-hidden="true" />
          {startLabel}
        </Button>
      </div>
    </div>
  );
}
