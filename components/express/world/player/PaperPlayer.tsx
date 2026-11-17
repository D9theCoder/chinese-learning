"use client";

import { useState } from "react";
import Link from "next/link";
import { CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { Confetti } from "@/components/writing/Confetti";
import type { RegionContent } from "@/lib/express/world/items";
import { worldHref } from "@/lib/express/routes";
import { BOSS_PASS_MARK, UNITS_PER_POINT } from "@/lib/express/world/rules";
import type { HandwritingResponse, ItemResponse } from "@/lib/express/world/scoring";
import {
  isPaperItemAnswered,
  movePaperPosition,
  retryPaperSession,
  setPaperResponse,
  type GradedPaper,
  type PaperSession,
} from "@/lib/express/world/session";
import {
  persistPaperProgress,
  recordWorldDestination,
  submitPaperAttempt,
} from "@/lib/express/world/session-storage";
import { playWorldSound } from "@/lib/express/world/sound";
import type { RegionWord } from "@/lib/express/world/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { AnswerKeyList } from "./AnswerKeyList";
import { ArtFrame, BossMonster, GeChanCompanion } from "../art";
import { WorldItemRenderer } from "./items/WorldItemRenderer";
import { cn } from "cn";

export function PaperPlayer({
  region,
  words,
  planetId,
  order,
  soundEnabled,
  initialSession,
  className,
}: {
  region: RegionContent;
  words: Readonly<Record<string, RegionWord>>;
  planetId: string;
  order: number;
  soundEnabled: boolean;
  initialSession: PaperSession;
  className?: string;
}) {
  const t = useT();
  const regionHref = worldHref({ kind: "region", planetId, order });
  const [session, setSession] = useState<PaperSession>(initialSession);
  const [phase, setPhase] = useState<"intro" | "active" | "result">("intro");
  const [graded, setGraded] = useState<GradedPaper | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confettiKey, setConfettiKey] = useState(0);

  const isBoss = session.kind === "boss";
  const paperTitle = isBoss
    ? t("Boss challenge")
    : t("Assessment {number}", { number: Math.ceil((session.afterLevel ?? 3) / 3) });
  const nodeHref = isBoss
    ? worldHref({ kind: "boss", planetId, order })
    : worldHref({
        kind: "assessment",
        planetId,
        order,
        index: Math.ceil((session.afterLevel ?? 3) / 3),
      });

  const currentItem = session.items[session.position];
  const currentResponse = currentItem ? session.responses[currentItem.id] : undefined;
  const currentAnswered = currentItem ? isPaperItemAnswered(currentItem, currentResponse) : false;
  const answeredCount = session.items.filter((item) =>
    isPaperItemAnswered(item, session.responses[item.id]),
  ).length;
  const isLast = session.position >= session.items.length - 1;

  function handleStart() {
    setPhase("active");
    void recordWorldDestination({
      href: nodeHref,
      label: paperTitle,
      position: session.position,
    });
  }

  function handleResponseChange(response: ItemResponse) {
    if (!currentItem) return;
    const nextSession = setPaperResponse(session, currentItem.id, response);
    setSession(nextSession);
    void persistPaperProgress(nextSession).catch(() => {});
  }

  function handleMove(nextPosition: number) {
    const nextSession = movePaperPosition(session, nextPosition);
    setSession(nextSession);
    void persistPaperProgress(nextSession).catch(() => {});
    void recordWorldDestination({
      href: nodeHref,
      label: paperTitle,
      position: nextSession.position,
    });
  }

  function handleOfflineSkip() {
    if (!currentItem || currentItem.type !== "handwriting") return;
    const skipped: HandwritingResponse = { mistakes: 4, completed: true };
    const updated = setPaperResponse(session, currentItem.id, skipped);
    const nextSession = isLast ? updated : movePaperPosition(updated, session.position + 1);
    setSession(nextSession);
    void persistPaperProgress(nextSession).catch(() => {});
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    try {
      const { graded: outcome } = await submitPaperAttempt(session, words);
      setGraded(outcome);
      setPhase("result");
      if (isBoss) {
        if (outcome.passed) {
          playWorldSound("bossDefeated", soundEnabled);
          setConfettiKey((key) => key + 1);
        } else {
          playWorldSound("bossHit", soundEnabled);
        }
      } else {
        playWorldSound("levelClear", soundEnabled);
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetry() {
    const nextSession = retryPaperSession({
      region,
      previous: session,
      latestBestScore: graded?.bestScore ?? session.previousBestScore,
    });
    setSession(nextSession);
    setGraded(null);
    setPhase("active");
    void persistPaperProgress(nextSession).catch(() => {});
  }

  return (
    <div
      className={cn("world-player", className)}
      data-world-screen={session.kind}
      data-paper-phase={phase}
      data-boss-passed={graded?.passed}
    >
      <header className="world-player-header">
        <Button asChild variant="ghost" size="icon">
          <Link href={regionHref} aria-label={t("Close and return to region")}>
            <CloseIcon aria-hidden="true" />
          </Link>
        </Button>
        <div className="world-player-progress">
          <div className="world-player-progress-meta">
            <span className="truncate font-semibold text-foreground">{paperTitle}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {phase === "intro"
                ? t("{count} items", { count: session.items.length })
                : phase === "result" && graded
                  ? `${graded.score.percent}%`
                  : `${session.position + 1} / ${session.items.length}`}
            </span>
          </div>
          <Progress
            tone="night"
            aria-label={t("Paper progress")}
            value={
              phase === "intro"
                ? 0
                : phase === "result"
                  ? session.items.length
                  : answeredCount
            }
            max={session.items.length}
            complete={phase === "result"}
          />
        </div>
      </header>

      {phase === "intro" ? (
        <section className="world-player-stage justify-items-center text-center">
          {isBoss ? (
            <ArtFrame size="xl">
              <BossMonster monsterId={region.id} state="idle" />
            </ArtFrame>
          ) : (
            <ArtFrame size="lg">
              <GeChanCompanion mood="neutral" />
            </ArtFrame>
          )}
          <div className="grid gap-1">
            <p className="m-0 text-(length:--type-micro) font-semibold uppercase tracking-wider text-muted-foreground">
              {region.title}
            </p>
            <h1 className="m-0 text-(length:--type-title) font-bold">{paperTitle}</h1>
          </div>
          <div className="grid w-full gap-1.5 rounded-(--radius) border border-border bg-surface px-4 py-3 text-(length:--type-label)">
            <p className="m-0 font-medium text-foreground">
              {isBoss
                ? t("{count} questions · Pass mark {mark}%", {
                    count: session.items.length,
                    mark: BOSS_PASS_MARK,
                  })
                : t("{count} questions · Scored, not counted toward region clear", {
                    count: session.items.length,
                  })}
            </p>
            <p className="m-0 text-muted-foreground">
              {t("Your score and full answer key appear together after the last question.")}
            </p>
            {session.previousBestScore !== null ? (
              <p className="m-0 font-semibold text-primary tabular-nums">
                {t("Best score: {score}%", { score: session.previousBestScore })}
              </p>
            ) : null}
            {session.resumed ? (
              <p className="m-0 text-info-text">
                {t("Resuming saved attempt · Question {current} of {total}", {
                  current: session.position + 1,
                  total: session.items.length,
                })}
              </p>
            ) : session.resetDueToContentChange ? (
              <p className="m-0 text-warning-text">
                {t("This region changed since your last try, so a new paper is ready.")}
              </p>
            ) : null}
          </div>
        </section>
      ) : phase === "active" && currentItem ? (
        <section className="world-player-stage">
          {isBoss ? (
            <div className="flex items-center justify-center gap-2">
              <ArtFrame size="md">
                <BossMonster monsterId={region.id} state="idle" />
              </ArtFrame>
            </div>
          ) : null}
          <WorldItemRenderer
            key={currentItem.id}
            item={currentItem}
            words={words}
            mode="deferred"
            value={currentResponse}
            onChange={handleResponseChange}
            onOfflineSkip={currentItem.type === "handwriting" ? handleOfflineSkip : undefined}
          />
        </section>
      ) : graded ? (
        <section className="world-player-stage world-player-results-stage">
          {isBoss && graded.passed ? <Confetti key={confettiKey} tier="cannons" /> : null}
          <div className="grid justify-items-center gap-2 rounded-(--radius) border border-border bg-surface px-4 py-4 text-center">
            {isBoss ? (
              <div className="flex items-end justify-center gap-3">
                <ArtFrame size="xl">
                  <BossMonster monsterId={region.id} state={graded.passed ? "defeated" : "triumphant"} />
                </ArtFrame>
                <ArtFrame size="md">
                  <GeChanCompanion mood={graded.passed ? "cheer" : "worried"} />
                </ArtFrame>
              </div>
            ) : (
              <ArtFrame size="lg">
                <GeChanCompanion mood="cheer" />
              </ArtFrame>
            )}
            <div className="flex items-center gap-2">
              {isBoss && graded.passed ? <Seal /> : null}
              <h1 className="m-0 text-(length:--type-title) font-bold">
                {isBoss
                  ? graded.passed
                    ? t("Boss defeated!")
                    : t("Boss not defeated")
                  : t("Assessment complete")}
              </h1>
            </div>
            <p className="m-0 text-(length:--type-headline) font-bold text-primary tabular-nums">
              {graded.score.percent}%
            </p>
            <p className="m-0 text-(length:--type-label) text-muted-foreground">
              {t("{earned} / {possible} points · Best {best}%", {
                earned: Number((graded.score.earnedUnits / UNITS_PER_POINT).toFixed(1)),
                possible: graded.score.maxUnits / UNITS_PER_POINT,
                best: graded.bestScore,
              })}
            </p>
            {isBoss && !graded.passed ? (
              <p className="m-0 text-(length:--type-label) text-error-text">
                {t("Score at least {mark}% to defeat this boss and clear the region.", {
                  mark: BOSS_PASS_MARK,
                })}
              </p>
            ) : !isBoss ? (
              <p className="m-0 text-(length:--type-micro) text-muted-foreground">
                {t("Assessments stay practice-only and never block or clear regions.")}
              </p>
            ) : null}
          </div>
          <AnswerKeyList entries={graded.answerKey} />
        </section>
      ) : null}

      {phase === "intro" ? (
        <footer className="world-player-footer">
          <Button asChild variant="secondary">
            <Link href={regionHref}>{t("Back to region")}</Link>
          </Button>
          <Button className="world-player-primary-action" onClick={handleStart}>
            {session.resumed
              ? t("Resume")
              : isBoss
                ? t("Challenge boss")
                : t("Start assessment")}
          </Button>
        </footer>
      ) : phase === "active" ? (
        <footer className="world-player-footer">
          <Button
            variant="secondary"
            disabled={session.position === 0}
            onClick={() => handleMove(session.position - 1)}
          >
            {t("Previous")}
          </Button>
          {isLast ? (
            <Button
              className="world-player-primary-action"
              disabled={!currentAnswered || submitting}
              onClick={handleSubmit}
            >
              {submitting ? t("Scoring…") : t("Submit")}
            </Button>
          ) : (
            <Button
              className="world-player-primary-action"
              disabled={!currentAnswered}
              onClick={() => handleMove(session.position + 1)}
            >
              {t("Next")}
            </Button>
          )}
        </footer>
      ) : (
        <footer className="world-player-footer">
          <Button asChild variant="secondary">
            <Link href={regionHref}>{t("Back to region")}</Link>
          </Button>
          <Button className="world-player-primary-action" onClick={handleRetry}>
            {t("Retry")}
          </Button>
        </footer>
      )}
    </div>
  );
}
