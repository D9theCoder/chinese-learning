"use client";

import { useState } from "react";
import { Icon } from "@/components/layout/Icon";
import { BossStage } from "@/components/express/world/boss/BossStage";
import { RevealView } from "@/components/express/world/boss/RevealView";
import { regionKey } from "@/lib/express/world/planets";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { WorldBackButton, WorldButton } from "@/components/express/world/ui/controls";
import type { RegionContent } from "@/lib/express/world/items";
import { worldHref } from "@/lib/express/routes";
import { BOSS_PASS_MARK } from "@/lib/express/world/rules";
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
import { WorldItemRenderer } from "./items/WorldItemRenderer";
import { cn } from "cn";

/**
 * The boss fight and the shadow duel. Intro (the boss, its taunt, the rules),
 * the fight (a shield ring around the boss with one segment per question,
 * cracked as each question is left, never on answering, so right and wrong
 * look identical; the question on a paper card; answers hidden), then the
 * reveal (see RevealView). The data layer, scoring and storage are the v1
 * engine unchanged.
 */
export function PaperPlayer({
  region,
  words,
  planetId,
  planetTitle,
  order,
  soundEnabled,
  initialSession,
  className,
}: {
  region: RegionContent;
  words: Readonly<Record<string, RegionWord>>;
  planetId: string;
  planetTitle: string;
  order: number;
  soundEnabled: boolean;
  initialSession: PaperSession;
  className?: string;
}) {
  const t = useT();
  const regionHref = worldHref({ kind: "region", planetId, order });
  const landingHref = worldHref({ kind: "planet", planetId });
  const [session, setSession] = useState<PaperSession>(initialSession);
  const [phase, setPhase] = useState<"intro" | "active" | "result">("intro");
  const [graded, setGraded] = useState<GradedPaper | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<"progress" | "submit" | null>(null);
  const [pendingSession, setPendingSession] = useState<PaperSession | null>(null);
  // The shield cracks on leaving a question forward. `cracked` is the furthest
  // question left; coming back with Previous never repairs or re-cracks it.
  const [cracked, setCracked] = useState(initialSession.position);
  const [runKey, setRunKey] = useState(0);

  const isBoss = session.kind === "boss";
  const total = session.items.length;
  const bossName = region.story?.boss.name ?? t("Boss");
  const paperTitle = isBoss
    ? bossName
    : t("Shadow duel {index}", { index: Math.ceil((session.afterLevel ?? 3) / 3) });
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
  const isLast = session.position >= total - 1;

  function saveProgress(nextSession: PaperSession) {
    setSaveError(null);
    setPendingSession(null);
    void persistPaperProgress(nextSession).catch(() => {
      setPendingSession(nextSession);
      setSaveError("progress");
    });
  }

  function crackTo(next: number) {
    if (next <= cracked) return;
    setCracked(next);
    playWorldSound("shieldCrack", soundEnabled);
  }

  function handleStart() {
    setPhase("active");
    void recordWorldDestination({ href: nodeHref, label: paperTitle, position: session.position });
  }

  function handleResponseChange(response: ItemResponse) {
    if (!currentItem) return;
    const nextSession = setPaperResponse(session, currentItem.id, response);
    setSession(nextSession);
    saveProgress(nextSession);
  }

  function handleMove(nextPosition: number) {
    if (nextPosition > session.position) crackTo(nextPosition);
    const nextSession = movePaperPosition(session, nextPosition);
    setSession(nextSession);
    saveProgress(nextSession);
    void recordWorldDestination({ href: nodeHref, label: paperTitle, position: nextSession.position });
  }

  function handleOfflineSkip() {
    if (!currentItem || currentItem.type !== "handwriting") return;
    const skipped: HandwritingResponse = { mistakes: 4, completed: true };
    const updated = setPaperResponse(session, currentItem.id, skipped);
    if (!isLast) crackTo(session.position + 1);
    const nextSession = isLast ? updated : movePaperPosition(updated, session.position + 1);
    setSession(nextSession);
    saveProgress(nextSession);
  }

  async function handleSubmit() {
    if (submitting) return;
    setSubmitting(true);
    setSaveError(null);
    try {
      // Save the attempt before anything plays, so leaving mid-reveal loses nothing.
      const { graded: outcome } = await submitPaperAttempt(session, words);
      crackTo(total);
      setRunKey((key) => key + 1);
      setPendingSession(null);
      setGraded(outcome);
      setPhase("result");
    } catch {
      setSaveError("submit");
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
    setCracked(0);
    setPhase("active");
    saveProgress(nextSession);
  }

  const heading =
    phase === "active"
      ? t("Question {current} of {total}", { current: session.position + 1, total })
      : region.title;

  return (
    <div
      className={cn("world-player", className)}
      data-world-screen={session.kind}
      data-paper-phase={phase}
      data-boss-passed={graded && isBoss ? graded.passed : undefined}
    >
      <header className="world-paper-header grid grid-cols-[2.75rem_minmax(0,1fr)_2.75rem] items-center gap-2.5">
        <WorldBackButton
          href={regionHref}
          leave={phase === "active"}
          label={phase === "active" ? t("Leave the fight") : t("Back to region")}
        />
        {phase === "active" ? (
          <h1 className="m-0 truncate text-center text-(length:--type-label) font-semibold tabular-nums">{heading}</h1>
        ) : (
          <p className="m-0 truncate text-center text-(length:--type-label) font-semibold tabular-nums">{heading}</p>
        )}
        <span aria-hidden="true" />
      </header>

      {phase === "intro" ? (
        // Arena first: the boss and its forming shield show alone, then the rules and Ge-chan's line
        // follow (boss-stage.css). A resumed attempt skips the wait.
        <section className="world-player-stage justify-items-center text-center" data-arena-first={session.resumed ? undefined : ""}>
          <div className="relative grid justify-items-center">
            <BossStage
              planetId={planetId}
              chapter={regionKey(order)}
              shadow={!isBoss}
              shield={{ count: total, cracked }}
              intro
              className="h-[clamp(120px,22dvh,240px)] w-auto"
            />
            <span aria-hidden="true" className="-mt-5 h-2.5 w-3/5 rounded-[50%] bg-night-deep opacity-60" />
          </div>
          <div className="world-plate grid w-full max-w-md gap-3 justify-self-center">
            <div className="grid gap-1">
              <h1 className="m-0 text-(length:--type-headline) leading-tight font-[650] tracking-tight">{paperTitle}</h1>
              {isBoss && region.story?.boss.taunt ? (
                <p className="m-0 text-(length:--type-body) text-cinnabar-bright italic">{region.story.boss.taunt}</p>
              ) : null}
            </div>
            <div className="grid gap-1 text-(length:--type-body)">
              <p className="m-0">
                {isBoss
                  ? t("{count} questions. Beat it with {mark}% or more.", { count: total, mark: BOSS_PASS_MARK })
                  : t("{count} questions. A duel with the boss's shadow, to get ready.", { count: total })}
              </p>
              <p className="m-0 text-on-night-muted">{t("You see your answers only at the end.")}</p>
              {session.previousBestScore !== null ? (
                <p className="m-0 font-semibold text-gold tabular-nums">
                  {t("Best score: {score}%", { score: session.previousBestScore })}
                </p>
              ) : null}
              {session.resumed ? (
                <p className="m-0 text-on-night-muted">
                  {t("Resuming saved attempt · Question {current} of {total}", { current: session.position + 1, total })}
                </p>
              ) : session.resetDueToContentChange ? (
                <p className="m-0 text-on-night-muted">{t("This region changed since your last try, so a new paper is ready.")}</p>
              ) : null}
            </div>
          </div>
          <div className="flex items-end justify-center gap-1 [@media(max-height:760px)]:hidden">
            <CastFigure castId="ge-chan" className="-mb-1 h-24 w-auto shrink-0" />
            <p className="relative m-0 mb-2 max-w-64 rounded-2xl bg-on-night px-3.5 py-3 text-left text-(length:--type-label) leading-snug text-night before:absolute before:bottom-4 before:-left-1.5 before:size-3 before:rotate-45 before:bg-on-night before:content-['']">
              {isBoss ? t("Take your time. You can do this!") : t("This is only practice. Nothing is lost if you miss.")}
            </p>
          </div>
        </section>
      ) : phase === "active" && currentItem ? (
        <section className="world-player-stage content-start!">
          <BossStage
            planetId={planetId}
            chapter={regionKey(order)}
            shadow={!isBoss}
            shield={{ count: total, cracked }}
            className="mx-auto h-[clamp(120px,24dvh,230px)] w-auto"
          />
          <div className="world-paper grid gap-3 rounded-2xl p-4">
            <WorldItemRenderer
              key={currentItem.id}
              item={currentItem}
              words={words}
              mode="deferred"
              value={currentResponse}
              onChange={handleResponseChange}
              onOfflineSkip={currentItem.type === "handwriting" ? handleOfflineSkip : undefined}
            />
          </div>
          {saveError ? (
            <StudyAlert variant="error">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="m-0">
                  {saveError === "submit"
                    ? t("Could not save your answers on this device.")
                    : t("Could not save your progress on this device.")}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={submitting}
                  onClick={() => {
                    if (saveError === "submit") void handleSubmit();
                    else saveProgress(pendingSession ?? session);
                  }}
                >
                  {t("Retry")}
                </Button>
              </div>
            </StudyAlert>
          ) : null}
        </section>
      ) : graded ? (
        <RevealView
          key={runKey}
          graded={graded}
          planetId={planetId}
          chapter={regionKey(order)}
          duel={!isBoss}
          story={region.story}
          planetTitle={planetTitle}
          landingHref={landingHref}
          regionHref={regionHref}
          soundEnabled={soundEnabled}
          onRetry={handleRetry}
        />
      ) : null}

      {phase === "intro" ? (
        <footer className="world-player-footer">
          <WorldButton tone={isBoss ? "cinnabar" : "paper"} size="large" className="world-player-primary-action" onClick={handleStart}>
            {session.resumed ? t("Resume") : isBoss ? t("Start the fight") : t("Start the duel")}
          </WorldButton>
        </footer>
      ) : phase === "active" ? (
        <footer className="world-player-footer">
          <WorldButton
            size="icon"
            aria-label={t("Previous")}
            disabled={session.position === 0}
            onClick={() => handleMove(session.position - 1)}
          >
            <Icon name="previous" />
          </WorldButton>
          {isLast ? (
            <WorldButton
              tone="paper"
              size="large"
              className="world-player-primary-action"
              disabled={!currentAnswered || submitting}
              onClick={handleSubmit}
            >
              {submitting ? t("Scoring…") : t("Submit")}
            </WorldButton>
          ) : (
            <WorldButton
              tone="paper"
              size="large"
              className="world-player-primary-action"
              disabled={!currentAnswered}
              onClick={() => handleMove(session.position + 1)}
            >
              {t("Next")}
            </WorldButton>
          )}
        </footer>
      ) : null}
    </div>
  );
}
