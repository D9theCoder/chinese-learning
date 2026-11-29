"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { Progress } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { Confetti } from "@/components/writing/Confetti";
import { WorldButton, WorldLink } from "@/components/express/world/ui/controls";
import { BOSS_PASS_MARK } from "@/lib/express/world/rules";
import { revealSteps, type RevealStep } from "@/lib/express/world/reveal";
import type { GradedPaper } from "@/lib/express/world/session";
import { playWorldSound } from "@/lib/express/world/sound";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AnswerKeyList } from "../player/AnswerKeyList";
import { BossStage, type BossReaction } from "./BossStage";
import { useReveal } from "./useReveal";

const HAN = /\p{Script=Han}/u;
/** Playback shows the latest few answers, so Skip stays where it is. */
const PLAYBACK_ROWS = 3;

/**
 * The result of a boss or shadow duel. After the last answer the shield
 * breaks and the answers play back one by one: a hit for full marks, a partial
 * hit for handwriting credit, a whiff for a miss, while the health bar falls
 * with the running score. At the pass mark the boss falls; below it, it
 * survives. Skip jumps to the end. Without motion (reduced motion, Celebrations
 * off) the ending, the list and the answer key show at once. The attempt is
 * already saved when this mounts; nothing here changes the score.
 */
export function RevealView({
  graded,
  planetId,
  chapter,
  duel,
  story,
  planetTitle,
  landingHref,
  regionHref,
  soundEnabled,
  onRetry,
}: {
  graded: GradedPaper;
  planetId: string;
  chapter?: string;
  duel: boolean;
  story?: { afterWin: string; afterLoss: string };
  planetTitle: string;
  landingHref: string;
  regionHref: string;
  soundEnabled: boolean;
  onRetry: () => void;
}) {
  const t = useT();
  const steps = useMemo(() => revealSteps(graded.results, BOSS_PASS_MARK), [graded.results]);
  // The saved verdict decides a boss; a duel has none, so it uses the mark.
  const passed = duel || graded.passed === undefined ? graded.score.percent >= BOSS_PASS_MARK : graded.passed;
  const heading = useRef<HTMLHeadingElement>(null);
  const [reaction, setReaction] = useState<BossReaction | null>(null);
  const [confettiKey, setConfettiKey] = useState(0);

  const reveal = useReveal(steps, {
    onStep: (step: RevealStep) => {
      setReaction({ kind: step.outcome, beat: step.index });
      playWorldSound(step.outcome === "hit" ? "bossHit" : step.outcome === "partial" ? "hitPartial" : "whiff", soundEnabled);
    },
    onEnd: () => {
      setReaction(null);
      if (passed) {
        playWorldSound(duel ? "levelClear" : "bossDefeated", soundEnabled);
        if (!duel) setConfettiKey((key) => key + 1);
      } else if (!duel) {
        playWorldSound("bossSurvives", soundEnabled);
      }
    },
  });

  // The button that started the reveal (Submit, Skip) is gone by now: move focus to the result.
  useEffect(() => {
    if (reveal.done) heading.current?.focus({ preventScroll: true });
  }, [reveal.done]);

  const lastShown = reveal.shown > 0 ? steps[reveal.shown - 1] : null;
  const health = reveal.done ? (steps.at(-1)?.health ?? 1) : (lastShown?.health ?? 1);
  const pose = reveal.done ? (passed ? "defeated" : "triumphant") : "idle";
  const healthPercent = Math.round(health * 100);

  const title = duel ? t("Shadow duel complete") : passed ? t("Boss defeated") : t("Boss not defeated");
  const scoreLine = duel
    ? t("You scored {score}%. A shadow duel is practice for the boss.", { score: graded.score.percent })
    : t("You scored {score}%. The pass mark is {mark}%.", { score: graded.score.percent, mark: BOSS_PASS_MARK });
  const line = duel
    ? passed
      ? t("Your shadow duel went well. You are ready for the boss!")
      : t("Good practice. Look at the answers below, then try again or face the boss.")
    : passed
      ? (story?.afterWin ?? t("You did it! This region's lantern is lit."))
      : (story?.afterLoss ?? t("Not yet. Every miss shows what to practise. Try again!"));

  return (
    <section className="world-player-stage world-player-results-stage content-start" data-reveal-done={reveal.done ? "" : undefined}>
      {reveal.done && passed && !duel ? <Confetti key={confettiKey} tier="cannons" /> : null}

      <p role="status" className="sr-only">
        {reveal.done ? `${title}. ${scoreLine}` : ""}
      </p>

      <BossStage
        planetId={planetId}
        chapter={chapter}
        shadow={duel}
        pose={pose}
        shield={{ count: graded.results.length, cracked: graded.results.length }}
        reaction={reaction}
        className="mx-auto h-[clamp(150px,26dvh,250px)] w-auto"
      />

      <div className="world-plate grid gap-1.5">
        <div className="flex justify-between text-(length:--type-micro) text-on-night-muted">
          <span>{duel ? t("Shadow health") : t("Boss health")}</span>
          <span className="tabular-nums">{healthPercent}%</span>
        </div>
        <Progress
          tone="night"
          aria-label={duel ? t("Shadow health") : t("Boss health")}
          value={healthPercent}
          max={100}
          valueText={`${healthPercent}%`}
          data-health=""
          className="h-2.5! rounded-(--radius-cell)! border! border-quiz-cinnabar-deep! bg-boss-ground!"
        />
      </div>

      {reveal.done ? (
        <div className="world-plate grid justify-items-center gap-1 text-center">
          <div className="flex items-center gap-2.5">
            {passed && !duel ? <Seal /> : null}
            <h1 ref={heading} tabIndex={-1} className="m-0 text-(length:--type-headline) leading-tight font-[650] tracking-tight">{title}</h1>
          </div>
          <p className="m-0 text-(length:--type-body)">{scoreLine}</p>
        </div>
      ) : (
        <h1 className="sr-only">{duel ? t("Checking shadow duel answers") : t("Checking boss answers")}</h1>
      )}

      <ol aria-label={t("Answers played back")} className="m-0 min-h-36 list-none rounded-2xl bg-night px-4 py-1" hidden={reveal.done}>
        {steps.slice(Math.max(0, reveal.shown - PLAYBACK_ROWS), reveal.shown).map((step) => {
          const entry = graded.answerKey[step.index];
          const prompt = entry?.promptSummary ?? "";
          const result = graded.results[step.index];
          return (
            <li key={step.index} data-outcome={step.outcome} className="flex min-h-11 items-center gap-3 border-night-hairline py-1 not-last:border-b">
              <span className="w-6 text-(length:--type-label) text-on-night-muted tabular-nums">{step.index + 1}</span>
              <span lang={HAN.test(prompt) ? "zh-Hans" : undefined} className={HAN.test(prompt) ? "min-w-0 flex-1 font-hanzi text-(length:--type-section)" : "min-w-0 flex-1 text-(length:--type-label)"}>
                {prompt}
              </span>
              <span className={step.outcome === "miss" ? "shrink-0 text-(length:--type-label) text-on-night-muted" : "shrink-0 text-(length:--type-label) font-[650] text-gold"}>
                {step.outcome === "hit"
                  ? t("Hit")
                  : step.outcome === "partial"
                    ? t("{percent}%, partial hit", { percent: Math.round((100 * (result?.earnedUnits ?? 0)) / Math.max(1, result?.maxUnits ?? 1)) })
                    : t("Miss")}
              </span>
            </li>
          );
        })}
      </ol>

      {reveal.done ? (
        <>
          <div className="flex items-end gap-1">
            <CastFigure castId="ge-chan" mood={passed ? "cheer" : "worried"} className="-mb-1 h-28 w-auto shrink-0" />
            <p className="relative m-0 mb-2 rounded-2xl bg-on-night px-3.5 py-3 text-(length:--type-label) leading-snug text-night before:absolute before:bottom-4 before:-left-1.5 before:size-3 before:rotate-45 before:bg-on-night before:content-['']">
              {line}
            </p>
          </div>
          <div className="grid gap-2.5">
            {passed && !duel ? (
              <WorldLink href={landingHref} tone="paper" size="large">
                {t("Back to {title}", { title: planetTitle })}
              </WorldLink>
            ) : (
              <WorldButton tone="paper" size="large" onClick={onRetry}>
                {t("Retry")}
              </WorldButton>
            )}
            <WorldLink href={regionHref} tone="night" size="large" transitionTypes={["world-out"]}>
              {t("Back to region")}
            </WorldLink>
          </div>
          <AnswerKeyList entries={graded.answerKey} />
        </>
      ) : (
        <WorldButton tone="night" size="large" className="mt-auto" onClick={reveal.skip}>
          {t("Skip")}
        </WorldButton>
      )}
    </section>
  );
}
