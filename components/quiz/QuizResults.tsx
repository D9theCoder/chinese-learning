import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { RestartIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { missedWords, summarize, type QuizGameState } from "@/lib/quiz/game";
import { quizHref } from "@/lib/quiz/deck";
import { difficultyLabels, modeLabels, newSeed } from "@/lib/quiz/labels";
import type { QuizConfig, QuizDeck } from "@/lib/quiz/types";
import { cn } from "cn";
import { AddMissedToReview } from "@/components/quiz/AddMissedToReview";
import { Confetti } from "@/components/writing/Confetti";
import { FinishScene } from "./QuizArt";
import { WordLine } from "./QuizParts";
import { useQuizMotionReduced } from "./use-prefers-reduced-motion";
import {
  quizBestBadgeClass,
  quizBestMarkClass,
  quizResultListClass,
  quizResultsPaperClass,
  quizStageFinishClass,
} from "./quiz-classes";

export function QuizResults({
  config,
  deck,
  state,
  chapters,
  best,
  storageError,
  heading,
}: {
  config: QuizConfig;
  deck: QuizDeck;
  state: QuizGameState;
  chapters: number[] | "all";
  best: { previous: number; isNew: boolean } | null;
  storageError: string;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  const t = useT();
  const router = useRouter();
  const summary = summarize(state);
  const revisit = missedWords(state, deck);
  const motionReduced = useQuizMotionReduced();
  // A cleared quiz fires the corner cannons once, when the results arrive.
  const [celebrate, setCelebrate] = useState(summary.outcome === "cleared");
  return (
    <div className={cn(quizStageFinishClass, "quiz-stage")} data-outcome={summary.outcome}>
      {celebrate && !motionReduced ? <Confetti tier="cannons" onDone={() => setCelebrate(false)} /> : null}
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
        className={cn(quizResultsPaperClass, "quiz-paper quiz-results")}
        aria-labelledby="quiz-results-title"
      >
        <h2 id="quiz-results-title" className="sr-only">
          <T>Results</T>
        </h2>
        {best?.isNew ? (
          <p className={quizBestBadgeClass}>
            <span className={quizBestMarkClass(motionReduced)} aria-hidden="true">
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
            <dd className="tabular-nums quiz-number">
              <T params={{ correct: summary.correct, answered: summary.answered }}>{"{correct} of {answered}"}</T>{" "}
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
      {storageError ? <StudyAlert variant="error">{t(storageError)}</StudyAlert> : null}
      <div className="grid gap-2.5 md:[grid-template-columns:1fr_1fr] quiz-finish-actions">
        <Button
          className="quiz-primary"
          onClick={() => router.push(quizHref({ ...config, chapters, seed: newSeed() }))}
        >
          <RestartIcon aria-hidden="true" />
          <T>Play again</T>
        </Button>
        <Button asChild variant="secondary">
          <Link href="/quiz"><T>Change quiz setup</T></Link>
        </Button>
      </div>
    </div>
  );
}
