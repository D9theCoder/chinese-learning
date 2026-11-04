"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Dices, Play } from "lucide-react";
import { NightPanel } from "@/components/ui/night-panel";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { Icon } from "@/components/layout/Icon";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { ComingSoonArt, ModeArt } from "./QuizArt";
import { db } from "@/lib/storage/db.client";
import { quizHref } from "@/lib/quiz/deck";
import { preferredVoice } from "@/lib/express/speech";
import { readVoiceSettings } from "@/lib/express/voice-settings";
import { chapterLabel, difficultyHints, difficultyLabels, lengthLabels, modeDescriptions, modeLabels, needsVoice, newSeed } from "@/lib/quiz/labels";
import {
  quizDifficulties,
  quizLengths,
  quizLives,
  quizModes,
  selectionCounts,
  type QuizChapterSummary,
  type QuizConfig,
  type QuizMode,
} from "@/lib/quiz/types";
import { cn } from "@/lib/utils";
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

const quizModeWindowClass = "block w-full mb-1.5 rounded-[8px] bg-(color:--quiz-night) overflow-hidden";

const quizModesClass =
  "grid [grid-template-columns:repeat(2,_minmax(0,_1fr))] gap-3 min-[640px]:[grid-template-columns:repeat(4,_minmax(0,_1fr))]";

const quizSetupClass =
  "[--quiz-night:var(--night)] [--quiz-night-deep:var(--night-deep)] [--quiz-on-night:var(--on-night)] [--quiz-on-night-muted:var(--on-night-muted)] [--quiz-cinnabar:var(--cinnabar)] [--quiz-cinnabar-deep:#8f2a27] [--quiz-gold:var(--gold)] [--quiz-gold-deep:var(--gold-deep)] [--quiz-glow:var(--glow)] [--quiz-paper:#fbfaf5] [--quiz-correct-border:#3f8a6f] [--quiz-wrong-bg:#fbe5e1] [--quiz-wrong-text:#7d211d] [--quiz-paper-hover:#ffffff] [--quiz-missed-hover:#f6d3cd] [--quiz-knew-hover:#a3dbc6] [--quiz-ease-spring:cubic-bezier(0.34,_1.56,_0.64,_1)] max-w-225";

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
const preferenceId = "quiz-setup";

/** Whether this device has a local Mandarin voice for Listen and pick. Voices
 * can arrive late, so a missing voice is only reported after a short wait. */
function useMandarinVoice() {
  const [status, setStatus] = useState<"checking" | "ready" | "missing">("checking");
  useEffect(() => {
    const engine = "speechSynthesis" in window ? window.speechSynthesis : undefined;
    if (!engine) {
      queueMicrotask(() => setStatus("missing"));
      return;
    }
    const check = () => {
      if (preferredVoice(engine.getVoices(), readVoiceSettings())) setStatus("ready");
    };
    check();
    const timer = setTimeout(() => setStatus((current) => (current === "ready" ? current : "missing")), 1500);
    engine.addEventListener("voiceschanged", check);
    return () => {
      clearTimeout(timer);
      engine.removeEventListener("voiceschanged", check);
    };
  }, []);
  return status;
}

export function QuizSetup({ chapters }: { chapters: QuizChapterSummary[] }) {
  const { t, language } = useLanguage();
  const router = useRouter();
  const mounted = useMemo(() => chapters.map((chapter) => chapter.lessonNumber), [chapters]);
  const [setup, setSetup] = useState<Setup>({
    mode: "choice",
    difficulty: "medium",
    scope: "chapters",
    chapters: mounted.slice(0, 1),
    length: 10,
    lives: 5,
  });
  const [starting, setStarting] = useState(false);
  const voice = useMandarinVoice();

  // Restore the last setup used on this device; ignore anything stale.
  useEffect(() => {
    db.preferences
      .get(preferenceId)
      .then((saved) => {
        if (typeof saved?.value !== "string") return;
        const value = JSON.parse(saved.value) as Partial<Setup>;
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
      if ((result.difficulty ?? "medium") === setup.difficulty)
        top[result.mode] = Math.max(top[result.mode] ?? 0, result.score);
    return top;
  }, [results, setup.difficulty]);

  const selected = setup.scope === "all" ? mounted : setup.chapters;
  const counts = selectionCounts(chapters.filter((chapter) => selected.includes(chapter.lessonNumber)));
  const available = counts[setup.mode];
  const voiceless = needsVoice(setup.mode) && voice !== "ready";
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
    if (!selected.length || !available || voiceless) return;
    setStarting(true);
    void db.preferences.put({ id: preferenceId, value: JSON.stringify(setup) }).catch(() => undefined);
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
      <div className="mb-7.5 page-intro">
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

      <section aria-labelledby="quiz-mode-title">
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
                data-warning={(needsVoice(mode) && voice === "missing") || undefined}
              >
                {needsVoice(mode) && voice === "missing"
                  ? t("Needs a Mandarin voice")
                  : bests[mode]
                    ? `Best ${bests[mode]!.toLocaleString("en")}`
                    : t("No runs yet")}
              </span>
            </Button>
          ))}
          <Button
            variant="secondary"
            className={cn(quizModeClass, "quiz-mode")}
            disabled
            aria-label={t("Coming soon: another game is on its way")}
          >
            <span className={cn(quizModeWindowClass, "quiz-mode-window")}>
              <ComingSoonArt />
            </span>
            <span className="font-[650] text-(length:--type-subheading) px-1 text-primary quiz-mode-name"><T>Coming soon</T></span>
            <span className={cn(quizModeCopyClass, "quiz-mode-copy")}><T>A new game is on its way.</T></span>
            <span className={cn(quizModeMetaClass, "quiz-mode-meta")}><T>Not playable yet</T></span>
          </Button>
        </div>
      </section>

      <section aria-labelledby="quiz-difficulty-title">
        <h2 id="quiz-difficulty-title"><T>Difficulty</T></h2>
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
        <p className="mt-3 small muted">{t(difficultyHints[setup.difficulty])}</p>
      </section>

      <section aria-labelledby="quiz-chapters-title">
        <div className={cn(sectionHeadingQuizChapterHeadingClass, "section-heading quiz-chapter-heading")}>
          <h2 id="quiz-chapters-title"><T>Chapters</T></h2>
          <Button variant="ghost" onClick={surprise}>
            <Dices aria-hidden="true" />
            <T>Surprise me</T>
          </Button>
        </div>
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
                  aria-label={`Chapter ${chapter.lessonNumber}: ${chapter.titleEn ?? chapter.titleZh}`}
                >
                  <span className="grid gap-px min-w-0">
                    <span className={cn(quizChapterNoQuizNumberClass, "quiz-chapter-no quiz-number")}>
                      <T>Chapter</T> {chapter.lessonNumber}
                    </span>
                    <span className={quizChapterTitleClass} lang="zh-Hans">
                      {chapter.titleZh}
                    </span>
                  </span>
                  <Check className={cn(quizChapterCheckClass, "quiz-chapter-check")} aria-hidden="true" />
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
      </section>

      <div className="flex flex-wrap gap-y-3 gap-x-10 mb-7.5">
        <section aria-labelledby="quiz-length-title">
          <h2 id="quiz-length-title">{t(lengthLabels[setup.mode])}</h2>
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
        </section>
        <section aria-labelledby="quiz-lives-title">
          <h2 id="quiz-lives-title"><T>Lanterns</T></h2>
          <SlidingGroup segmented className="quiz-segmented" role="group" aria-labelledby="quiz-lives-title">
            {quizLives.map((lives) => (
              <Button
                key={lives}
                variant="secondary"
                aria-pressed={setup.lives === lives}
                onClick={() => update({ lives })}
              >
                {lives === 5 ? "5, relaxed" : "3, strict"}
              </Button>
            ))}
          </SlidingGroup>
        </section>
      </div>

      <NightPanel as="div" className="py-5.5 px-6 mb-7.5 quiz-start">
        <p className="small" role="status">
          {needsVoice(setup.mode) && voice === "checking"
            ? t("Checking for a Mandarin voice on this device…")
            : voiceless
              ? t("{mode} needs a local Mandarin voice. Install or enable one in your device settings, then reload this page.", { mode: t(modeLabels[setup.mode]) })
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
          disabled={!selected.length || !available || voiceless || starting}
          onClick={start}
        >
          <Play aria-hidden="true" />
          {starting ? t("Starting…") : t("Start quiz")}
        </Button>
        <p className="small muted">
          <T>Power-ups: 50/50 removes two wrong answers or extra tiles, Shield blocks one miss, Skip swaps a question. Every 5 in a row earns another or relights a lantern. The last question is a boss round worth double.</T>
        </p>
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
                    {t(modeLabels[result.mode])} · {t(difficultyLabels[result.difficulty ?? "medium"])}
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
                      ? `Cleared, ${result.correct}/${result.answered}`
                      : `Out at ${result.answered}/${result.length}`}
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
