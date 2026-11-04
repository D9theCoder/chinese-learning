"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { Check, RotateCcw, Shield, SkipForward, Split, Square, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { StudyAlert } from "@/components/ui/study-alert";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Icon } from "@/components/layout/Icon";
import {
  DevicePronunciationProvider,
  PronunciationNotice,
  SoundButton,
  usePronunciation,
} from "@/components/express/Pronunciation";
import { BonusFuse, ComboFlame, FinishScene, Lantern, SealStamp } from "./QuizArt";
import { db } from "@/lib/storage/db.client";
import {
  canSplit,
  createGame,
  isBossRound,
  isTimed,
  currentQuestion,
  isResumable,
  missedWords,
  multiplier,
  questionWords,
  quizReducer,
  rewardEvery,
  splitChoices,
  summarize,
  type PowerUp,
  type QuizGameState,
  type Reward,
} from "@/lib/quiz/game";
import { quizHref } from "@/lib/quiz/deck";
import { chapterLabel, difficultyLabels, modeLabels, newSeed, quizText } from "@/lib/quiz/labels";
import type { ChoiceQuestion, FillQuestion, MatchQuestion, QuizConfig, QuizDeck, QuizQuestion, QuizWord, ScrambleQuestion } from "@/lib/quiz/types";
import { cn } from "@/lib/utils";
import { AddMissedToReview } from "@/components/review/AddMissedToReview";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const quizBestBadgeClass =
  "flex items-center gap-2.5 mt-0 mb-3.5 mx-0 font-[650] text-(color:--quiz-cinnabar-deep)";

const quizBestMarkClass =
  "grid place-items-center w-9 h-9 rounded-[6px] bg-(color:--quiz-cinnabar) text-(color:--quiz-paper) font-bold [transform:rotate(-8deg)] [animation:seal-stamp_520ms_var(--motion-ease-out)_400ms_backwards]";

const quizBlankClass =
  "inline-flex items-baseline justify-center gap-1.5 min-w-[2.6em] mx-1 py-0 px-2 border-b-3 border-b-(color:--quiz-gold-deep) rounded-[5px_5px_0_0] [vertical-align:baseline] data-[state=open]:bg-[rgb(227_181_79_/_0.16)] data-[state=open]:[animation:blank-breathe_2.4s_ease-in-out_infinite] data-[state=correct]:bg-accent data-[state=correct]:border-(color:--quiz-correct-border) data-[state=wrong]:bg-(color:--quiz-wrong-bg) data-[state=wrong]:border-(color:--quiz-cinnabar)";

const quizCardMetaClass =
  "absolute top-3 left-5 m-0 text-(length:--type-micro) font-semibold text-muted-foreground";

const quizCardQuizPaperClass =
  "bg-(color:--quiz-paper) text-foreground rounded-(--radius) relative pt-5.5 pb-6 px-5 flex-[1_1_auto] min-h-37.5 flex flex-col justify-center [animation:card-enter_360ms_var(--motion-ease-out)] data-[result=wrong]:[animation:card-shake_420ms_ease-in-out] md:min-h-45 md:pt-6 md:pb-6.5 md:px-7 [@media_(max-height:_760px)]:min-h-30 [@media_(max-height:_760px)]:py-3.5";

const quizChoiceKeyClass =
  "grid place-items-center flex-none w-7 h-7 rounded-[7px] bg-muted text-muted-foreground text-(length:--type-label) font-bold tabular-nums";

const quizChoicesClass =
  "grid [grid-template-columns:1fr] gap-2.5 data-[lang=zh]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] md:data-[lang=en]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]";

const quizComboValueClass = "text-(length:--type-label) font-semibold text-(color:--quiz-on-night-muted)";

const quizFeedbackQuizPaperClass =
  "bg-(color:--quiz-paper) text-foreground rounded-(--radius) pt-4.5 pb-5 px-5 [animation:feedback-rise_320ms_var(--motion-ease-out)] [@media_(max-height:_760px)]:pt-3 [@media_(max-height:_760px)]:pb-3.5 [@media_(max-height:_760px)]:px-4";

const quizFlashFaceQuizFlashBackClass =
  "[grid-area:1_/_1] flex flex-col items-center justify-center gap-1.5 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]";

const quizFlashFaceQuizFlashFrontClass =
  "[grid-area:1_/_1] flex flex-col items-center justify-center gap-1.5 text-center [backface-visibility:hidden]";

const quizFlashInnerClass =
  "relative grid min-h-52.5 [transform-style:preserve-3d] [transition:transform_560ms_var(--motion-ease-out)] cursor-pointer";

const quizHanziClass =
  "text-(length:--type-review) font-[450] leading-[1.3] tracking-[0.04em] text-foreground [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

const quizHanziQuizHanziSmallClass =
  "[font-size:2rem] font-[450] leading-[1.3] tracking-[0.04em] text-foreground [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

const quizHanziQuizPromptZhClass =
  "[font-size:clamp(1.6rem,_6vw,_2.4rem)] font-[450] leading-[1.3] tracking-[0.04em] text-foreground mt-2.5 mb-0 mx-auto text-center [overflow-wrap:anywhere] [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

const quizHudClass = "grid [grid-template-columns:auto_minmax(0,_1fr)_auto] items-center gap-3";

const quizKeysClass = "hidden m-0 text-center [@media_(hover:_hover)]:[@media_(pointer:_fine)]:block";

const quizListenRippleClass =
  "absolute inset-0 -z-[1] rounded-[inherit] border-2 border-gold-deep opacity-0 pointer-events-none dark:border-gold";

const quizPaperQuizResultsClass =
  "bg-(color:--quiz-paper) text-foreground rounded-(--radius) pt-4.5 pb-5 px-5 text-left";

const quizPointsPopClass =
  "absolute right-0 top-full text-(length:--type-label) font-bold text-(color:--quiz-glow) pointer-events-none [animation:points-pop_1100ms_var(--motion-ease-out)_forwards]";

const quizPowerCountQuizNumberClass =
  "tabular-nums absolute top-1.5 right-2 min-w-5 h-5 px-[5px] rounded-[8px] bg-(color:--quiz-gold) text-(color:--quiz-night-deep) text-(length:--type-micro) font-bold leading-[20px]";

const quizPowerupsClass = "grid [grid-template-columns:repeat(3,_minmax(0,_1fr))] gap-2 mt-auto";

const quizPromptClass =
  "text-(length:--type-section) mt-3.5 mb-1.5 mx-0 text-center [text-wrap:balance] focus:[outline:none]";

const quizPromptPinyinClass =
  "[&.pinyin]:mt-3.5 [&.pinyin]:mb-0 [&.pinyin]:mx-auto [&.pinyin]:[font-size:clamp(1.5rem,_6vw,_2rem)] [&.pinyin]:text-center";

const quizResultListClass =
  "grid [grid-template-columns:repeat(auto-fit,_minmax(120px,_1fr))] gap-y-2.5 gap-x-4 m-0";

const quizRewardBurstClass =
  "w-3.5 h-3.5 flex-none rounded-[50%] bg-(color:--quiz-gold) [box-shadow:0_0_0_0_rgb(227_181_79_/_0.6)] [animation:reward-burst_1.2s_var(--motion-ease-out)_2]";

const quizRewardClass =
  "relative flex items-center gap-2.5 mt-0 mb-2.5 mx-0 py-2 px-3 rounded-[8px] bg-warning text-warning-text font-semibold";

const quizScoreClass =
  "relative m-0 min-w-[4.5ch] text-right text-(length:--type-title) font-[650] text-(color:--quiz-gold) leading-[1.2]";

const quizSentenceClass =
  "mt-4 mb-2 mx-auto max-w-none text-center [font-size:clamp(1.45rem,_5.4vw,_2rem)] leading-[1.9] tracking-[0.04em] [overflow-wrap:anywhere]";

const quizShieldArcClass =
  "absolute [inset:-10px_-6px_auto] w-[calc(100%_+_12px)] h-6.5 overflow-visible pointer-events-none";

const quizStageClass =
  "[--quiz-night:var(--night)] [--quiz-night-deep:var(--night-deep)] [--quiz-on-night:var(--on-night)] [--quiz-on-night-muted:var(--on-night-muted)] [--quiz-cinnabar:var(--cinnabar)] [--quiz-cinnabar-deep:#8f2a27] [--quiz-gold:var(--gold)] [--quiz-gold-deep:var(--gold-deep)] [--quiz-glow:var(--glow)] [--quiz-paper:#fbfaf5] [--quiz-correct-border:#3f8a6f] [--quiz-wrong-bg:#fbe5e1] [--quiz-wrong-text:#7d211d] [--quiz-paper-hover:#ffffff] [--quiz-missed-hover:#f6d3cd] [--quiz-knew-hover:#a3dbc6] [--quiz-ease-spring:cubic-bezier(0.34,_1.56,_0.64,_1)] relative flex flex-col gap-3 mx--5.5 pt-3.5 pb-4.5 px-4.5 h-[calc(100dvh_-_var(--chrome-top,_76px)_-_var(--chrome-nav,_5rem))] overflow-y-auto [overscroll-behavior:contain] [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255_/_0.3)_transparent] [background:radial-gradient(120%_60%_at_50%_-10%,_rgb(255_210_122_/_0.16),_transparent_60%),_var(--quiz-night)] text-(color:--quiz-on-night) [isolation:isolate] max-[420px]:mx--4.5 max-[420px]:px-3.5 md:max-w-180 md:my-0 md:mx-auto md:pt-5 md:pb-5.5 md:px-7 md:rounded-[18px] md:h-[min(880px,_calc(100dvh_-_var(--chrome-top,_76px)_-_44px))] [@media_(max-height:_760px)]:gap-2 [@media_(max-height:_760px)]:pt-2.5 [@media_(max-height:_760px)]:pb-3";

const quizStageQuizFinishClass =
  "[--quiz-night:var(--night)] [--quiz-night-deep:var(--night-deep)] [--quiz-on-night:var(--on-night)] [--quiz-on-night-muted:var(--on-night-muted)] [--quiz-cinnabar:var(--cinnabar)] [--quiz-cinnabar-deep:#8f2a27] [--quiz-gold:var(--gold)] [--quiz-gold-deep:var(--gold-deep)] [--quiz-glow:var(--glow)] [--quiz-paper:#fbfaf5] [--quiz-correct-border:#3f8a6f] [--quiz-wrong-bg:#fbe5e1] [--quiz-wrong-text:#7d211d] [--quiz-paper-hover:#ffffff] [--quiz-missed-hover:#f6d3cd] [--quiz-knew-hover:#a3dbc6] [--quiz-ease-spring:cubic-bezier(0.34,_1.56,_0.64,_1)] relative flex flex-col gap-3 mx--5.5 pt-3.5 pb-4.5 px-4.5 h-[calc(100dvh_-_var(--chrome-top,_76px)_-_var(--chrome-nav,_5rem))] overflow-y-auto [overscroll-behavior:contain] [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255_/_0.3)_transparent] [background:radial-gradient(120%_60%_at_50%_-10%,_rgb(255_210_122_/_0.16),_transparent_60%),_var(--quiz-night)] text-(color:--quiz-on-night) [isolation:isolate] items-stretch text-center pt-6 max-[420px]:mx--4.5 max-[420px]:px-3.5 md:max-w-180 md:my-0 md:mx-auto md:pt-5 md:pb-5.5 md:px-7 md:rounded-[18px] md:h-[min(880px,_calc(100dvh_-_var(--chrome-top,_76px)_-_44px))] [@media_(max-height:_760px)]:gap-2 [@media_(max-height:_760px)]:pt-2.5 [@media_(max-height:_760px)]:pb-3";

const quizTileColumnClass = "grid content-start gap-2.5";

const quizTileClass =
  "min-h-14 justify-start gap-2 py-2 px-3 text-left whitespace-normal data-[picked=true]:border-(color:--quiz-gold) data-[picked=true]:bg-(color:--quiz-paper-hover) data-[picked=true]:[box-shadow:0_0_0_2px_var(--quiz-gold)]";

const quizScrambleRowClass =
  "flex flex-wrap items-center justify-center gap-2 min-h-17 py-2.5 px-3 rounded-(--radius) border-2 border-dashed border-(color:--quiz-on-night-muted)";

const bonusSeconds = 10;
const rewardText: Record<Reward, string> = {
  life: "a lantern relit",
  shield: "+1 Shield",
  split: "+1 50/50",
  skip: "+1 Skip",
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Publishes the real header and bottom-nav heights so the stage fits the viewport at any text size. */
function useChromeSize() {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>(".app-header");
    const nav = document.querySelector<HTMLElement>(".bottom-nav");
    const measure = () => {
      root.style.setProperty("--chrome-top", `${header?.offsetHeight ?? 76}px`);
      root.style.setProperty("--chrome-nav", `${nav?.offsetHeight ?? 0}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    for (const node of [header, nav]) if (node) observer?.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--chrome-top");
      root.style.removeProperty("--chrome-nav");
    };
  }, []);
}

type Props = {
  config: QuizConfig;
  deck: QuizDeck;
  href: string;
  chapters: number[] | "all";
  all: boolean;
};

export function QuizGame(props: Props) {
  useChromeSize();
  return (
    <DevicePronunciationProvider scope={props.href}>
      <QuizRun key={props.href} {...props} />
    </DevicePronunciationProvider>
  );
}

function QuizRun({ config, deck, href, chapters, all }: Props) {
  const t = useT();
  const chapterText = chapterLabel(config.chapters, all, t);
  const router = useRouter();
  const speech = usePronunciation();
  const reduced = usePrefersReducedMotion();
  const [state, dispatch] = useReducer(
    (current: QuizGameState, action: Parameters<typeof quizReducer>[1]) => quizReducer(current, action, deck),
    undefined,
    () => createGame(href, deck, config.lives, config.difficulty),
  );
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [best, setBest] = useState<{ previous: number; isNew: boolean } | null>(null);
  const question = currentQuestion(state, deck);
  const startedAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const fuse = useRef<SVGSVGElement>(null);
  const saved = useRef(false);
  // Listen and pick starts its speed-bonus clock on the first play, not on arrival.
  const [heardKey, setHeardKey] = useState("");

  // Resume a matching unfinished run, then keep the saved run current.
  useEffect(() => {
    let cancelled = false;
    db.quizSessions
      .get("current")
      .then((session) => {
        if (!cancelled && isResumable(session?.state, href, deck))
          dispatch({ type: "restore", state: session.state });
      })
      .catch(() => {
        if (!cancelled)
          setStorageError("Your quiz progress cannot be saved on this device. You can still play this run.");
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [href, deck]);
  useEffect(() => {
    if (!ready) return;
    if (state.phase === "finished") {
      if (saved.current || !state.answers.length) return;
      saved.current = true;
      const summary = summarize(state);
      const missed = missedWords(state, deck).map((word) => word.id);
      void db
        .transaction("rw", db.quizResults, db.quizSessions, async () => {
          const previous = await db.quizResults.filter((result) => result.mode === config.mode && (result.difficulty ?? "medium") === config.difficulty).toArray();
          const previousBest = previous.reduce((top, result) => Math.max(top, result.score), 0);
          await db.quizResults.add({
            id: `${Date.now().toString(36)}-${config.seed}`,
            mode: config.mode,
            difficulty: config.difficulty,
            chapters: config.chapters,
            length: state.order.length,
            lives: config.lives,
            score: state.score,
            correct: summary.correct,
            answered: summary.answered,
            bestStreak: state.bestStreak,
            outcome: summary.outcome,
            missedWordIds: missed.slice(0, 100),
            finishedAt: new Date().toISOString(),
          });
          await db.quizSessions.delete("current");
          return previousBest;
        })
        .then((previousBest) =>
          setBest({ previous: previousBest, isNew: state.score > previousBest && state.score > 0 }),
        )
        .catch(() => setStorageError("This result could not be saved to your quiz history."));
      return;
    }
    db.quizSessions
      .put({ id: "current", state, updatedAt: new Date().toISOString() })
      .catch(() =>
        setStorageError("Your quiz progress cannot be saved on this device. You can still play this run."),
      );
  }, [ready, state, config, deck]);

  // Each question starts its speed-bonus clock and takes focus for screen readers.
  const questionKey = `${state.index}:${question?.id ?? ""}`;
  const listening = question?.kind === "choice" && Boolean(question.audio);
  const clockStarted = !listening || heardKey === questionKey;
  function playWord() {
    if (question?.kind !== "choice" || !question.audio || !speech) return;
    speech.speak(listenId(question), question.audio);
    if (heardKey !== questionKey && state.phase === "question") {
      setHeardKey(questionKey);
      startedAt.current = performance.now();
    }
  }
  useEffect(() => {
    if (!ready || state.phase !== "question") return;
    startedAt.current = performance.now();
    heading.current?.focus({ preventScroll: true });
    // Only the question change restarts the clock; phase changes do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, questionKey]);
  useEffect(() => {
    if (state.phase === "finished") heading.current?.focus({ preventScroll: true });
    if (state.phase === "feedback") {
      fuse.current?.pauseAnimations?.();
      continueButton.current?.focus({ preventScroll: true });
    }
  }, [state.phase]);

  function answer(choice: number | null, correct: boolean) {
    if (state.phase !== "question" || !question) return;
    const elapsed = !isTimed(question) || !clockStarted ? null : performance.now() - startedAt.current;
    dispatch({ type: "answer", choice, correct, elapsedMs: elapsed });
    const streak = correct ? state.streak + 1 : 0;
    const shielded = !correct && state.shield;
    const lives = correct ? state.lives : shielded ? state.lives : state.lives - 1;
    setAnnouncement(
      correct
        ? t("Correct. Combo ×{multiplier}.", { multiplier: multiplier(streak) })
        : `${shielded ? t("Shield blocked the miss.") : t("Lantern lost. {lives} of {max} left.", { lives, max: state.maxLives })} ${solutionText(t, question)}`,
    );
  }
  function usePower(kind: PowerUp) {
    if (!question) return;
    if (kind === "split") {
      dispatch({ type: "split", hidden: splitChoices(question) });
      setAnnouncement(t("Two wrong answers removed."));
    } else if (kind === "shield") {
      dispatch({ type: "shield" });
      setAnnouncement(t("Shield raised. Your next miss costs no lantern."));
    } else {
      speech?.stop();
      dispatch({ type: "skip" });
      setAnnouncement(t("Question skipped. Here is a new one."));
    }
  }
  function next() {
    speech?.stop();
    dispatch({ type: "next" });
    setAnnouncement("");
  }

  // Keys 1–4 answer, Enter continues, Space turns a flash card.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || !question) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      const onControl = Boolean(target?.closest("button, a, summary"));
      if (state.phase === "question" && (question.kind === "choice" || question.kind === "fill") && /^[1-4]$/.test(event.key)) {
        const choice = Number(event.key) - 1;
        const total = question.kind === "fill" ? question.options.length : question.choices.length;
        if (choice < total && !state.hidden.includes(choice)) {
          event.preventDefault();
          answer(choice, choice === question.answer);
        }
      } else if (state.phase === "question" && question.kind === "flash" && !onControl && event.key === " ") {
        event.preventDefault();
        dispatch({ type: "flip" });
      } else if (question.kind === "choice" && question.audio && !onControl && event.key === " ") {
        event.preventDefault();
        playWord();
      } else if (state.phase === "feedback" && !onControl && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!deck.questions.length)
    return (
      <StudyEmpty>
        <h1><T>No questions in this selection</T></h1>
        <p>
          <T params={{ mode: modeLabels[config.mode] }} translate={["mode"]}>{"These chapters have no {mode} questions yet. Choose other chapters or another game."}</T>
        </p>
        <Button asChild>
          <Link href="/quiz"><T>Change quiz setup</T></Link>
        </Button>
      </StudyEmpty>
    );

  if (state.phase === "finished") {
    const summary = summarize(state);
    const revisit = missedWords(state, deck);
    return (
      <div className={cn(quizStageQuizFinishClass, "quiz-stage")} data-outcome={summary.outcome}>
        <FinishScene outcome={summary.outcome} />
        <div className="quiz-finish-copy">
          <h1 tabIndex={-1} ref={heading}>
            {summary.outcome === "cleared" ? t("Quiz cleared") : t("Out of lanterns")}
          </h1>
          <p>
            {summary.outcome === "cleared"
              ? t(state.lives === 1 ? "You finished all {total} questions with {lives} lantern still lit." : "You finished all {total} questions with {lives} lanterns still lit.", { total: state.order.length, lives: state.lives })
              : t("Your last lantern went out at question {number} of {total}.", { number: state.answers.length, total: state.order.length })}
          </p>
        </div>
        <section
          className={cn(quizPaperQuizResultsClass, "quiz-paper quiz-results")}
          aria-labelledby="quiz-results-title"
        >
          <h2 id="quiz-results-title" className="sr-only">
            <T>Results</T>
          </h2>
          {best?.isNew ? (
            <p className={quizBestBadgeClass}>
              <span className={quizBestMarkClass} aria-hidden="true">
                最
              </span>
              <T params={{ mode: modeLabels[config.mode], difficulty: difficultyLabels[config.difficulty] }} translate={["mode", "difficulty"]}>{"New personal best for {mode} on {difficulty}"}</T>
            </p>
          ) : null}
          <dl className={cn(quizResultListClass, "quiz-result-list")}>
            <div>
              <dt><T>Score</T></dt>
              <dd className="tabular-nums quiz-number">{state.score.toLocaleString("en")}</dd>
            </div>
            <div>
              <dt><T>Correct</T></dt>
              <dd>
                <span className="tabular-nums quiz-number">{summary.correct}</span> of {summary.answered}{" "}
                <span className="muted">({summary.accuracy}%)</span>
              </dd>
            </div>
            <div>
              <dt><T>Best streak</T></dt>
              <dd className="tabular-nums quiz-number">{state.bestStreak}</dd>
            </div>
            {best && !best.isNew && best.previous > 0 ? (
              <div>
                <dt><T>Personal best</T></dt>
                <dd className="tabular-nums quiz-number">{best.previous.toLocaleString("en")}</dd>
              </div>
            ) : null}
          </dl>
          {revisit.length ? (
            <>
              <h3><T>Words to revisit</T></h3>
              <ul className="list-none m-0 p-0 quiz-revisit">
                {revisit.map((word) => (
                  <li key={word.id}>
                    <WordLine word={word} link />
                  </li>
                ))}
              </ul>
              <AddMissedToReview words={revisit} />
            </>
          ) : (
            <p className="mt-4 mb-0 mx-0 text-success-text font-semibold"><T>No misses this run.</T></p>
          )}
        </section>
        {storageError ? <StudyAlert variant="error">{storageError}</StudyAlert> : null}
        <div className="grid gap-2.5 md:[grid-template-columns:1fr_1fr] quiz-finish-actions">
          <Button
            className="quiz-primary"
            onClick={() => router.push(quizHref({ ...config, chapters, seed: newSeed() }))}
          >
            <RotateCcw aria-hidden="true" />
            <T>Play again</T>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/quiz"><T>Change quiz setup</T></Link>
          </Button>
        </div>
      </div>
    );
  }

  if (!question || !ready)
    return (
      <div className={cn(quizStageClass, "quiz-stage")} aria-busy="true">
        <p className="m-auto text-(color:--quiz-on-night-muted)"><T>Lighting the lanterns…</T></p>
      </div>
    );

  const feedback = state.phase === "feedback" ? state.feedback : null;
  const level = multiplier(state.streak) as 1 | 2 | 3;
  const toReward = rewardEvery - (state.streak % rewardEvery);
  const timed = isTimed(question);
  return (
    <div className={cn(quizStageClass, "quiz-stage")} data-mode={config.mode} data-phase={state.phase}>
      <header className={quizHudClass}>
        <Button asChild variant="ghost" size="icon" className="quiz-quit">
          <Link href="/quiz" aria-label={t("Leave quiz. Your progress is saved.")}>
            <X aria-hidden="true" />
          </Link>
        </Button>
        <div className="quiz-progress">
          <p>
            <span>
              {t(modeLabels[config.mode])} · {chapterText}
            </span>
            <span className="tabular-nums quiz-number">
              {state.index + 1} / {state.order.length}
            </span>
          </p>
          <Progress
            tone="night"
            aria-label={t("Quiz progress")}
            value={state.answers.length}
            max={state.order.length}
          />
        </div>
        <p className={quizScoreClass} aria-label={`Score ${state.score}`}>
          <span className="tabular-nums quiz-number">{state.score.toLocaleString("en")}</span>
          {feedback?.correct ? (
            <span className={quizPointsPopClass} key={state.answers.length} aria-hidden="true">
              +{feedback.points}
            </span>
          ) : null}
        </p>
      </header>

      <div className="flex items-end justify-between gap-4">
        <div
          className="relative flex gap-1 pt-0 pb-1 px-1.5 quiz-lanterns"
          data-shield={state.shield}
          role="img"
          aria-label={`${state.lives} of ${state.maxLives} lanterns lit${state.shield ? ", shield raised" : ""}`}
        >
          {Array.from({ length: state.maxLives }, (_, index) => (
            <Lantern key={index} index={index} lit={index < state.lives} />
          ))}
          {state.shield ? (
            <svg
              className={cn(quizShieldArcClass, "quiz-shield-arc")}
              viewBox="0 0 100 30"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M2 28C14 4 86 4 98 28" pathLength={1} />
            </svg>
          ) : null}
        </div>
        <div className="flex items-end gap-1.5 text-right quiz-combo" data-level={level}>
          <ComboFlame level={level} />
          <div>
            <p className={cn(quizComboValueClass, "quiz-combo-value")}>
              <T params={{ level }}>{"×{level} combo"}</T>
            </p>
            <p
              className="flex justify-end gap-1 mt-1 quiz-reward-meter"
              aria-label={`${toReward} more correct for a reward`}
            >
              {Array.from({ length: rewardEvery }, (_, index) => (
                <span key={index} data-filled={index < state.streak % rewardEvery} />
              ))}
            </p>
          </div>
        </div>
      </div>

      {timed ? (
        <BonusTimer
          key={`bonus:${questionKey}:${clockStarted}`}
          waiting={!clockStarted}
          listening={listening}
          running={state.phase === "question" && clockStarted}
          animate={!reduced && clockStarted}
          fuse={fuse}
        />
      ) : null}

      <section
        key={questionKey}
        className={cn(quizCardQuizPaperClass, "quiz-paper")}
        data-result={feedback ? (feedback.correct ? "correct" : "wrong") : undefined}
        aria-labelledby="quiz-question"
      >
        <p className={quizCardMetaClass}>
          <T params={{ number: question.lessonNumber }}>{"Chapter {number}"}</T>
          {question.kind === "choice" && question.tag ? ` · ${quizText(t, question.tag)}` : null}
          {` · ${t(difficultyLabels[config.difficulty])}`}
          {isBossRound(state) ? ` · ${t("Boss round, double points")}` : null}
        </p>
        {feedback?.correct ? <SealStamp /> : null}
        <QuestionBody
          question={question}
          state={state}
          heading={heading}
          flip={() => dispatch({ type: "flip" })}
          onPlay={playWord}
        />
      </section>

      {question.kind === "flash" ? (
        <FlashActions
          state={state}
          onFlip={() => dispatch({ type: "flip" })}
          onRate={(knew) => answer(null, knew)}
        />
      ) : question.kind === "match" ? (
        <MatchBoard
          key={questionKey}
          question={question}
          state={state}
          onMiss={(wordIds) => {
            dispatch({ type: "miss", wordIds });
            setAnnouncement(
              state.shield
                ? t("Not a pair. Shield blocked the miss.")
                : `${t("Not a pair.")} ${t("Lantern lost. {lives} of {max} left.", { lives: Math.max(0, state.lives - 1), max: state.maxLives })}`,
            );
          }}
          onMatch={(word) => setAnnouncement(`Matched ${word.hanzi}, ${word.meaning}.`)}
          onCleared={(flawless) => {
            dispatch({ type: "answer", choice: null, correct: flawless, elapsedMs: null, cleared: true });
            setAnnouncement(`Board cleared. Combo ×${multiplier(state.streak + 1)}.`);
          }}
        />
      ) : question.kind === "scramble" ? (
        <ScrambleBoard
          key={questionKey}
          question={question}
          state={state}
          onCheck={(correct) => answer(null, correct)}
        />
      ) : (
        <ChoiceGrid
          question={question}
          state={state}
          onAnswer={(choice) => answer(choice, choice === question.answer)}
        />
      )}

      {feedback ? (
        <section
          className={cn(quizFeedbackQuizPaperClass, "quiz-feedback quiz-paper")}
          data-correct={feedback.correct}
          aria-labelledby="quiz-feedback-title"
        >
          <h2 id="quiz-feedback-title">
            {feedback.correct ? (
              <Check aria-hidden="true" />
            ) : feedback.shieldUsed ? (
              <Shield aria-hidden="true" />
            ) : (
              <X aria-hidden="true" />
            )}
            {feedback.correct
              ? `${question.kind === "match" ? t("Board cleared") : t("Correct")}, +${feedback.points}`
              : feedback.shieldUsed
                ? t("Missed, but your shield held")
                : question.kind === "flash"
                  ? t("Keep practicing this one")
                  : t("Not quite")}
          </h2>
          {feedback.reward ? (
            <p className={quizRewardClass}>
              <span className={quizRewardBurstClass} aria-hidden="true" />
              <T params={{ count: rewardEvery }}>{"{count} in a row:"}</T> <T>{rewardText[feedback.reward]}</T>
            </p>
          ) : null}
          <Solution question={question} />
          <Button ref={continueButton} className="w-full quiz-primary button-block" onClick={next}>
            {state.lives === 0
              ? t("See results")
              : state.index + 1 >= state.order.length
                ? t("Finish quiz")
                : t("Next question")}
            <Icon name="arrow" />
          </Button>
        </section>
      ) : null}

      <div className={quizPowerupsClass} role="group" aria-label={t("Power-ups")}>
        <PowerButton
          kind="split"
          label="50/50"
          count={state.powerUps.split}
          icon={<Split aria-hidden="true" />}
          description={t("Remove two wrong answers")}
          disabled={state.phase !== "question" || !canSplit(question) || state.hidden.length > 0}
          onUse={usePower}
        />
        <PowerButton
          kind="shield"
          label={t("Shield")}
          count={state.powerUps.shield}
          icon={<Shield aria-hidden="true" />}
          description={t("Your next miss costs no lantern")}
          active={state.shield}
          disabled={state.phase !== "question" || state.shield}
          onUse={usePower}
        />
        <PowerButton
          kind="skip"
          label={t("Skip")}
          count={state.powerUps.skip}
          icon={<SkipForward aria-hidden="true" />}
          description={t("Swap this question for another")}
          disabled={state.phase !== "question" || state.reserveUsed >= deck.reserve.length}
          onUse={usePower}
        />
      </div>
      <p className={cn(quizKeysClass, "small")}>
        <T>{keysHint(config.mode)}</T>
      </p>
      {storageError ? <StudyAlert variant="error">{storageError}</StudyAlert> : null}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function BonusTimer({
  running,
  waiting,
  listening,
  animate,
  fuse,
}: {
  running: boolean;
  waiting: boolean;
  /** Listen and pick waits for the first play, so its row also reserves that label. */
  listening: boolean;
  animate: boolean;
  fuse: React.RefObject<SVGSVGElement | null>;
}) {
  const [tier, setTier] = useState<50 | 25 | 0>(50);
  useEffect(() => {
    if (!running) return;
    const half = setTimeout(() => setTier(25), (bonusSeconds / 2) * 1000);
    const end = setTimeout(() => setTier(0), bonusSeconds * 1000);
    return () => {
      clearTimeout(half);
      clearTimeout(end);
    };
  }, [running]);
  return (
    <div className="flex items-center justify-end gap-2.5 mt--1 quiz-bonus" data-tier={tier}>
      <BonusFuse ref={fuse} seconds={bonusSeconds} animate={animate} />
      {/* Every label shares one grid cell, so the row keeps the width of the
          longest and the fuse never shifts when the word is first played. */}
      <p className="small grid">
        {(listening ? (["waiting", "running", "out"] as const) : (["running", "out"] as const)).map((label) => {
          const shown = waiting ? label === "waiting" : tier ? label === "running" : label === "out";
          return (
            <span
              key={label}
              className={cn("col-start-1 row-start-1", shown ? undefined : "invisible")}
              aria-hidden={shown ? undefined : true}
            >
              {label === "waiting" ? (
                <>
                  <T params={{ points: 50 }}>{"Speed bonus +{points} starts when you play the word"}</T>
                </>
              ) : label === "running" ? (
                <>
                  <T params={{ points: tier || 50 }}>{"Speed bonus +{points}"}</T>
                </>
              ) : (
                <T>Speed bonus burned out</T>
              )}
            </span>
          );
        })}
      </p>
    </div>
  );
}

function QuestionBody({
  question,
  state,
  heading,
  flip,
  onPlay,
}: {
  question: QuizQuestion;
  state: QuizGameState;
  heading: React.RefObject<HTMLHeadingElement | null>;
  flip: () => void;
  onPlay: () => void;
}) {
  const t = useT();
  if (question.kind === "flash")
    return (
      <div className="[perspective:1100px] quiz-flash" data-flipped={state.flipped}>
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className="sr-only">
          {state.flipped
            ? t("Answer for {hanzi}", { hanzi: question.word.hanzi })
            : t("What is {hanzi}? Recall its pinyin and meaning.", { hanzi: question.word.hanzi })}
        </h2>
        <div
          className={cn(quizFlashInnerClass, "quiz-flash-inner")}
          onClick={state.flipped ? undefined : flip}
          aria-hidden="true"
        >
          <div className={cn(quizFlashFaceQuizFlashFrontClass, "quiz-flash-front")}>
            <span className={cn(quizHanziClass, "quiz-hanzi")} lang="zh-Hans">
              {question.word.hanzi}
            </span>
            <span className="small muted"><T>Recall its pinyin and meaning</T></span>
          </div>
          <div className={cn(quizFlashFaceQuizFlashBackClass, "quiz-flash-back")}>
            <span className={cn(quizHanziQuizHanziSmallClass, "quiz-hanzi")} lang="zh-Hans">
              {question.word.hanzi}
            </span>
            <span className="pinyin">
              <PinyinText>{question.word.pinyin}</PinyinText>
            </span>
            <span>{question.word.meaning}</span>
          </div>
        </div>
        {state.flipped ? (
          <div className="absolute right-3 bottom-3">
            <p className="sr-only">
              {question.word.pinyin}. {question.word.meaning}.
            </p>
            <SoundButton id={`quiz:${question.word.id}`} hanzi={question.word.hanzi} />
          </div>
        ) : null}
      </div>
    );
  if (question.kind === "fill") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    const chosen = feedback?.choice ?? null;
    return (
      <div className="quiz-fill">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Choose the word that fills the gap.</T>
        </h2>
        <p className={quizSentenceClass} lang="zh-Hans">
          {question.before}
          <span
            className={cn(quizBlankClass, "quiz-blank")}
            data-state={feedback ? (feedback.correct ? "correct" : "wrong") : "open"}
          >
            {feedback ? (
              <>
                {!feedback.correct && chosen !== null ? <del>{question.options[chosen]}</del> : null}
                <ins>{question.options[question.answer]}</ins>
              </>
            ) : (
              <span className="sr-only"><T>blank</T></span>
            )}
          </span>
          {question.after}
        </p>
        {question.hideTranslation && !feedback ? (
          <p className="my-0 mx-auto text-center text-muted-foreground"><T>English hint hidden on Hard</T></p>
        ) : (
          <p className="my-0 mx-auto text-center text-muted-foreground">{question.translation}</p>
        )}
        {feedback && question.pinyin ? (
          <p className="pinyin">
            <PinyinText>{question.pinyin}</PinyinText>
          </p>
        ) : null}
      </div>
    );
  }
  if (question.kind === "match")
    return (
      <div className="quiz-choice-question">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Link each word to its meaning.</T>
        </h2>
        <p className="my-0 mx-auto text-center text-muted-foreground">
          <T>Tap a word, then its meaning. A wrong link puts out a lantern.</T>
        </p>
      </div>
    );
  if (question.kind === "scramble") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    return (
      <div className="quiz-fill">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Put the words in order.</T>
        </h2>
        <p className="my-0 mx-auto text-center text-muted-foreground">{question.translation}</p>
        {feedback ? (
          <>
            <p className={quizSentenceClass} lang="zh-Hans">
              {question.sentence}
            </p>
            {question.pinyin ? (
              <p className="pinyin">
                <PinyinText>{question.pinyin}</PinyinText>
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }
  if (question.audio) return <ListenPrompt question={question} heading={heading} onPlay={onPlay} />;
  return (
    <div className="quiz-choice-question">
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
        {quizText(t, question.prompt)}
      </h2>
      {question.promptZh ? (
        <p className={cn(quizHanziQuizPromptZhClass, "quiz-hanzi")} lang="zh-Hans">
          {question.promptZh}
        </p>
      ) : null}
      {question.promptPinyin ? (
        <p className={cn(quizPromptPinyinClass, "pinyin")}>
          <PinyinText>{question.promptPinyin}</PinyinText>
        </p>
      ) : null}
    </div>
  );
}

const listenId = (question: QuizQuestion) => `listen:${question.id}`;

/** Listen and pick: the word is heard, never shown, until the answer is in.
 * Playback is always the learner's tap or Space; nothing autoplays. */
function ListenPrompt({
  question,
  heading,
  onPlay,
}: {
  question: QuizQuestion & { kind: "choice" };
  heading: React.RefObject<HTMLHeadingElement | null>;
  onPlay: () => void;
}) {
  const t = useT();
  const speech = usePronunciation();
  const id = listenId(question);
  const speaking = speech?.state.active === id;
  const available = Boolean(speech?.state.available);
  return (
    <div
      className="quiz-choice-question grid justify-items-center gap-3 quiz-listen"
      data-speaking={speaking || undefined}
    >
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
        {question.prompt}
      </h2>
      <Button
        className="quiz-listen-play"
        disabled={!available}
        aria-pressed={speaking}
        aria-label={speaking ? t("Stop the word") : t("Play the word")}
        onClick={onPlay}
      >
        <span className={cn(quizListenRippleClass, "quiz-listen-ripple")} aria-hidden="true" />
        <span className={cn(quizListenRippleClass, "quiz-listen-ripple")} aria-hidden="true" />
        {speaking ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </Button>
      {available ? (
        <p className="small muted">
          {speaking ? t("Listening…") : t("Tap to hear the word, as often as you like.")}
        </p>
      ) : speech?.state.status === "loading_voices" ? (
        <p className="small muted" role="status">
          <T>Checking device pronunciation…</T>
        </p>
      ) : (
        <PronunciationNotice />
      )}
    </div>
  );
}

function ChoiceGrid({
  question,
  state,
  onAnswer,
}: {
  question: ChoiceQuestion | FillQuestion;
  state: QuizGameState;
  onAnswer: (choice: number) => void;
}) {
  const t = useT();
  const options = question.kind === "fill" ? question.options : question.choices;
  const zh = question.kind === "fill" || question.choiceLang === "zh";
  const feedback = state.phase === "feedback" ? state.feedback : null;
  return (
    <div
      className={cn(quizChoicesClass, "quiz-choices")}
      data-lang={zh ? "zh" : "en"}
      role="group"
      aria-label={t("Answers")}
    >
      {options.map((option, index) => {
        const split = state.hidden.includes(index);
        const result = feedback
          ? index === question.answer
            ? "correct"
            : index === feedback.choice
              ? "wrong"
              : "idle"
          : undefined;
        return (
          <Button
            key={index}
            variant="secondary"
            className="quiz-choice"
            data-result={result}
            data-split={split || undefined}
            disabled={Boolean(feedback) || split}
            aria-hidden={split || undefined}
            tabIndex={split ? -1 : undefined}
            onClick={() => onAnswer(index)}
          >
            <span className={cn(quizChoiceKeyClass, "quiz-choice-key")} aria-hidden="true">
              {index + 1}
            </span>
            <span
              className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text"
              lang={zh ? "zh-Hans" : undefined}
            >
              {option}
            </span>
            {result === "correct" ? <Check className="ml-auto" aria-label={t("Correct answer")} /> : null}
            {result === "wrong" ? <X className="ml-auto" aria-label={t("Your answer")} /> : null}
          </Button>
        );
      })}
    </div>
  );
}

function FlashActions({
  state,
  onFlip,
  onRate,
}: {
  state: QuizGameState;
  onFlip: () => void;
  onRate: (knew: boolean) => void;
}) {
  if (state.phase !== "question") return null;
  if (!state.flipped)
    return (
      <div className="grid gap-2.5">
        <Button className="w-full quiz-primary button-block" onClick={onFlip}>
          <T>Show answer</T>
        </Button>
      </div>
    );
  return (
    <div className="grid gap-2.5 [grid-template-columns:1fr_1fr]">
      <Button variant="secondary" className="quiz-rate" data-rate="missed" onClick={() => onRate(false)}>
        <X aria-hidden="true" />
        <T>Still learning</T>
      </Button>
      <Button variant="secondary" className="quiz-rate" data-rate="knew" onClick={() => onRate(true)}>
        <Check aria-hidden="true" /><T>I knew it</T>
      </Button>
    </div>
  );
}

function PowerButton({
  kind,
  label,
  description,
  count,
  icon,
  disabled,
  active,
  onUse,
}: {
  kind: PowerUp;
  label: string;
  description: string;
  count: number;
  icon: ReactNode;
  disabled: boolean;
  active?: boolean;
  onUse: (kind: PowerUp) => void;
}) {
  return (
    <Button
      variant="ghost"
      className="quiz-power"
      data-power={kind}
      data-active={active || undefined}
      disabled={disabled || count < 1}
      aria-pressed={active ?? undefined}
      aria-label={`${label}: ${description}. ${count} left.`}
      title={description}
      onClick={() => onUse(kind)}
    >
      {icon}
      <span>{label}</span>
      <span className={cn(quizPowerCountQuizNumberClass, "quiz-number")} aria-hidden="true">
        {count}
      </span>
    </Button>
  );
}

function Solution({ question }: { question: QuizQuestion }) {
  const t = useT();
  const words = questionWords(question);
  return (
    <div className="quiz-solution">
      {question.kind === "choice" && question.explanation ? <p>{quizText(t, question.explanation)}</p> : null}
      <ul className="list-none m-0 p-0 quiz-words">
        {words.map((word) => (
          <li key={word.id}>
            <WordLine word={word} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function WordLine({ word, link }: { word: QuizWord; link?: boolean }) {
  return (
    <span className="flex items-center justify-between gap-3 py-2 quiz-word">
      <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 min-w-0 quiz-word-text">
        <span className="zh" lang="zh-Hans">
          {word.hanzi}
        </span>
        <span className="pinyin">
          <PinyinText>{word.pinyin}</PinyinText>
        </span>
        <span className="text-muted-foreground [flex-basis:100%]">{word.meaning}</span>
        {link ? (
          <Link
            className="small"
            href={`/vocabulary?${new URLSearchParams({ q: word.hanzi, item: word.id })}`}
          >
            <T params={{ number: word.lessonNumber }}>{"Chapter {number} word details"}</T>
          </Link>
        ) : null}
      </span>
      <SoundButton id={`quiz-word:${word.id}`} hanzi={word.hanzi} />
    </span>
  );
}

function keysHint(mode: QuizConfig["mode"]) {
  if (mode === "listen" || mode === "tone") return "Keys: 1–4 answer · Space plays the word · Enter continues";
  if (mode === "match" || mode === "scramble") return "Tab to a tile and press Enter or Space · Enter continues";
  return "Keys: 1–4 answer · Space turns a card · Enter continues";
}

/** Pair Lanterns: pick a word, then its meaning. Each wrong link costs a lantern
 * at once; clearing the board scores like a question. */
function MatchBoard({
  question,
  state,
  onMiss,
  onMatch,
  onCleared,
}: {
  question: MatchQuestion;
  state: QuizGameState;
  onMiss: (wordIds: string[]) => void;
  onMatch: (word: QuizWord) => void;
  onCleared: (flawless: boolean) => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState<{ side: "hanzi" | "meaning"; id: string } | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const locked = state.phase !== "question";

  function choose(side: "hanzi" | "meaning", id: string) {
    if (locked || wrong.length || done.includes(id)) return;
    if (!picked || picked.side === side) {
      setPicked(picked?.side === side && picked.id === id ? null : { side, id });
      return;
    }
    const hanziId = side === "hanzi" ? id : picked.id;
    const meaningId = side === "meaning" ? id : picked.id;
    setPicked(null);
    if (hanziId === meaningId) {
      const next = [...done, hanziId];
      setDone(next);
      const word = question.hanzi.find((entry) => entry.id === hanziId);
      if (word) onMatch(word);
      if (next.length === question.hanzi.length) onCleared(misses === 0);
      return;
    }
    setMisses(misses + 1);
    setWrong([`hanzi:${hanziId}`, `meaning:${meaningId}`]);
    onMiss([hanziId, meaningId]);
    timer.current = setTimeout(() => setWrong([]), 650);
  }
  function tile(side: "hanzi" | "meaning", word: QuizWord) {
    const matched = done.includes(word.id);
    const isPicked = picked?.side === side && picked.id === word.id;
    const result = matched ? "correct" : wrong.includes(`${side}:${word.id}`) ? "wrong" : undefined;
    return (
      <Button
        key={word.id}
        variant="secondary"
        className={cn(quizTileClass, "quiz-choice")}
        data-result={result}
        data-picked={isPicked || undefined}
        aria-pressed={matched ? undefined : isPicked}
        disabled={locked || matched}
        onClick={() => choose(side, word.id)}
      >
        {side === "hanzi" ? (
          <span className="grid min-w-0">
            <span className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text" lang="zh-Hans">
              {word.hanzi}
            </span>
            {question.showPinyin || matched ? (
              <span className="pinyin small">
                <PinyinText>{word.pinyin}</PinyinText>
              </span>
            ) : null}
          </span>
        ) : (
          <span className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text">{word.meaning}</span>
        )}
        {matched ? <Check className="ml-auto" aria-label={t("Matched")} /> : null}
      </Button>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 quiz-match" data-phase={state.phase}>
      <div className={quizTileColumnClass} role="group" aria-label={t("Words")}>
        {question.hanzi.map((word) => tile("hanzi", word))}
      </div>
      <div className={quizTileColumnClass} role="group" aria-label={t("Meanings")}>
        {question.meanings.map((word) => tile("meaning", word))}
      </div>
    </div>
  );
}

/** Sentence Scramble: tap tiles into the answer row, tap one there to take it
 * back, then check. Extra tiles (and 50/50) belong to Medium and Hard. */
function ScrambleBoard({
  question,
  state,
  onCheck,
}: {
  question: ScrambleQuestion;
  state: QuizGameState;
  onCheck: (correct: boolean) => void;
}) {
  const t = useT();
  const [placed, setPlaced] = useState<number[]>([]);
  const feedback = state.phase === "feedback" ? state.feedback : null;
  const needed = question.tiles.filter((tile) => !tile.decoy).length;
  const attempt = placed.map((index) => question.tiles[index].text).join("");
  const place = (index: number) => {
    if (!feedback && placed.length < needed) setPlaced([...placed, index]);
  };
  const remove = (index: number) => {
    if (!feedback) setPlaced(placed.filter((entry) => entry !== index));
  };
  return (
    <div className="grid gap-3 quiz-scramble" data-phase={state.phase}>
      <div className={quizScrambleRowClass} role="group" aria-label={t("Your sentence")}>
        {placed.map((tileIndex, position) => {
          const good = feedback ? question.answer.startsWith(placed.slice(0, position + 1).map((entry) => question.tiles[entry].text).join("")) : undefined;
          return (
            <Button
              key={tileIndex}
              variant="secondary"
              className={cn(quizTileClass, "min-h-12 quiz-choice")}
              data-result={good === undefined ? undefined : good ? "correct" : "wrong"}
              disabled={Boolean(feedback)}
              aria-label={`${question.tiles[tileIndex].text}, position ${position + 1}. Tap to remove.`}
              onClick={() => remove(tileIndex)}
            >
              <span className="quiz-choice-text" lang="zh-Hans">
                {question.tiles[tileIndex].text}
              </span>
            </Button>
          );
        })}
        {placed.length === 0 ? (
          <span className="small text-(color:--quiz-on-night-muted)"><T>Tap the words below, in order.</T></span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t("Word tiles")}>
        {question.tiles.map((tile, index) => {
          if (placed.includes(index)) return null;
          const split = state.hidden.includes(index);
          return (
            <Button
              key={index}
              variant="secondary"
              className={cn(quizTileClass, "min-h-12 quiz-choice")}
              data-split={split || undefined}
              data-result={feedback && tile.decoy ? "idle" : undefined}
              disabled={Boolean(feedback) || split || placed.length >= needed}
              aria-hidden={split || undefined}
              tabIndex={split ? -1 : undefined}
              onClick={() => place(index)}
            >
              <span className="quiz-choice-text" lang="zh-Hans">
                {tile.text}
              </span>
            </Button>
          );
        })}
      </div>
      {feedback ? null : (
        <div className="grid gap-2.5 [grid-template-columns:1fr_2fr]">
          <Button variant="secondary" disabled={!placed.length} onClick={() => setPlaced([])}>
            <T>Clear</T>
          </Button>
          <Button className="quiz-primary" disabled={placed.length < needed} onClick={() => onCheck(attempt === question.answer)}>
            <T>Check sentence</T>
          </Button>
        </div>
      )}
    </div>
  );
}

function solutionText(t: ReturnType<typeof useT>, question: QuizQuestion) {
  if (question.kind === "flash")
    return `${question.word.hanzi}: ${question.word.pinyin}, ${question.word.meaning}.`;
  if (question.kind === "fill") return t("The answer is {answer}.", { answer: question.options[question.answer] });
  if (question.kind === "match")
    return t("The pairs are {pairs}.", { pairs: question.hanzi.map((word) => `${word.hanzi}, ${word.meaning}`).join("; ") });
  if (question.kind === "scramble") return t("The sentence is {sentence}", { sentence: question.sentence });
  return t("The answer is {answer}.", { answer: question.choices[question.answer] });
}
