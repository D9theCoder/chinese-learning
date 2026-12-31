import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ShieldIcon, SkipIcon, SplitIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { SoundButton } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { canSplit, questionWords, type PowerUp, type QuizGameState } from "@/lib/quiz/game";
import { quizText } from "@/lib/quiz/labels";
import type { QuizQuestion, QuizWord } from "@/lib/quiz/types";
import { cn } from "cn";
import { BonusFuse } from "./QuizArt";
import { quizPowerCountClass, quizPowerupsClass } from "./quiz-classes";

const bonusSeconds = 10;

export function PowerUps({
  question,
  state,
  reserveLength,
  onUse,
}: {
  question: QuizQuestion;
  state: QuizGameState;
  reserveLength: number;
  onUse: (kind: PowerUp) => void;
}) {
  const t = useT();
  return (
    <div className={quizPowerupsClass} role="group" aria-label={t("Power-ups")}>
      <PowerButton
        kind="split"
        label="50/50"
        count={state.powerUps.split}
        icon={<SplitIcon aria-hidden="true" />}
        description={t("Remove two wrong answers")}
        disabled={state.phase !== "question" || !canSplit(question) || state.hidden.length > 0}
        onUse={onUse}
      />
      <PowerButton
        kind="shield"
        label={t("Shield")}
        count={state.powerUps.shield}
        icon={<ShieldIcon aria-hidden="true" />}
        description={t("Your next miss costs no lantern")}
        active={state.shield}
        disabled={state.phase !== "question" || state.shield}
        onUse={onUse}
      />
      <PowerButton
        kind="skip"
        label={t("Skip")}
        count={state.powerUps.skip}
        icon={<SkipIcon aria-hidden="true" />}
        description={t("Swap this question for another")}
        disabled={state.phase !== "question" || state.reserveUsed >= reserveLength}
        onUse={onUse}
      />
    </div>
  );
}

export function BonusTimer({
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
    <div className="flex items-center justify-end gap-2.5 -mt-1 quiz-bonus" data-tier={tier}>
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

export function PowerButton({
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
  const t = useT();
  return (
    <Button
      variant="ghost"
      className="quiz-power"
      data-power={kind}
      data-active={active || undefined}
      disabled={disabled || count < 1}
      aria-pressed={active ?? undefined}
      aria-label={t("{label}: {description}. {count} left.", { label, description, count })}
      title={description}
      onClick={() => onUse(kind)}
    >
      {icon}
      <span>{label}</span>
      <span className={cn(quizPowerCountClass, "quiz-number")} aria-hidden="true">
        {count}
      </span>
    </Button>
  );
}

export function Solution({ question }: { question: QuizQuestion }) {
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

export function WordLine({ word, link }: { word: QuizWord; link?: boolean }) {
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
