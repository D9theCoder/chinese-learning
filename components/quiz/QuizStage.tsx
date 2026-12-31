import Link from "next/link";
import { CheckIcon, CloseIcon, ShieldIcon, SkipIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Icon } from "@/components/layout/Icon";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { rewardEvery, type QuizGameState, type Reward } from "@/lib/quiz/game";
import { modeLabels } from "@/lib/quiz/labels";
import type { QuizConfig, QuizQuestion } from "@/lib/quiz/types";
import { cn } from "cn";
import { ComboFlame, Lantern } from "./QuizArt";
import { BonusTimer, Solution } from "./QuizParts";
import { useQuizMotionReduced } from "./use-prefers-reduced-motion";
import {
  quizComboValueClass,
  quizFeedbackPaperClass,
  quizHudClass,
  quizPointsPopClass,
  quizRewardBurstClass,
  quizRewardClass,
  quizScoreClass,
  quizShieldArcClass,
} from "./quiz-classes";

const rewardText: Record<Reward, string> = {
  life: "a lantern relit",
  shield: "+1 Shield",
  split: "+1 50/50",
  skip: "+1 Skip",
};

export function QuizHud({
  config,
  chapterText,
  state,
  feedback,
  level,
  toReward,
  questionKey,
  timed,
  listening,
  clockStarted,
  reduced,
  fuse,
}: {
  config: QuizConfig;
  chapterText: string;
  state: QuizGameState;
  feedback: QuizGameState["feedback"];
  level: 1 | 2 | 3;
  toReward: number;
  questionKey: string;
  timed: boolean;
  listening: boolean;
  clockStarted: boolean;
  reduced: boolean;
  fuse: React.RefObject<SVGSVGElement | null>;
}) {
  const t = useT();
  const motionReduced = useQuizMotionReduced();
  return (
    <>
      <header className={quizHudClass}>
        <Button asChild variant="ghost" size="icon" className="quiz-quit">
          <Link href="/quiz" aria-label={t("Leave quiz. Your progress is saved.")}>
            <CloseIcon aria-hidden="true" />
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
        <p className={quizScoreClass} aria-label={t("Score {score}", { score: state.score })}>
          <span className="tabular-nums quiz-number">{state.score.toLocaleString("en")}</span>
          {feedback?.correct && !motionReduced ? (
            <span className={quizPointsPopClass(motionReduced)} key={state.answers.length} aria-hidden="true">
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
          aria-label={t(state.shield ? "{lit} of {total} lanterns lit, shield raised" : "{lit} of {total} lanterns lit", { lit: state.lives, total: state.maxLives })}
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
              aria-label={t("{count} more correct for a reward", { count: toReward })}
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
    </>
  );
}

export function QuizFeedback({
  question,
  state,
  feedback,
  continueButton,
  onNext,
}: {
  question: QuizQuestion;
  state: QuizGameState;
  feedback: NonNullable<QuizGameState["feedback"]>;
  continueButton: React.RefObject<HTMLButtonElement | null>;
  onNext: () => void;
}) {
  const t = useT();
  const motionReduced = useQuizMotionReduced();
  return (
    <section
      className={cn(quizFeedbackPaperClass(motionReduced), "quiz-feedback quiz-paper")}
      data-correct={feedback.correct}
      aria-labelledby="quiz-feedback-title"
    >
      <h2 id="quiz-feedback-title">
        {feedback.correct ? (
          <CheckIcon aria-hidden="true" />
        ) : feedback.skipped ? (
          <SkipIcon aria-hidden="true" />
        ) : feedback.shieldUsed ? (
          <ShieldIcon aria-hidden="true" />
        ) : (
          <CloseIcon aria-hidden="true" />
        )}
        {feedback.correct
          ? `${question.kind === "match" ? t("Board cleared") : t("Correct")}, +${feedback.points}`
          : feedback.skipped
            ? t("Speaking skipped")
            : feedback.shieldUsed
              ? t("Missed, but your shield held")
              : question.kind === "flash"
                ? t("Keep practising this one")
                : t("Not quite")}
      </h2>
      {feedback.reward ? (
        <p className={quizRewardClass}>
          <span className={quizRewardBurstClass(motionReduced)} aria-hidden="true" />
          <T params={{ count: rewardEvery }}>{"{count} in a row:"}</T> <T>{rewardText[feedback.reward]}</T>
        </p>
      ) : null}
      <Solution question={question} />
      <Button ref={continueButton} className="w-full quiz-primary button-block" onClick={onNext}>
        {state.lives === 0
          ? t("See results")
          : state.index + 1 >= state.order.length
            ? t("Finish quiz")
            : t("Next question")}
        <Icon name="arrow" />
      </Button>
    </section>
  );
}
