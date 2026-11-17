"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import type { RegionContent, RegionItem } from "@/lib/express/world/items";
import { worldHref } from "@/lib/express/routes";
import type { ItemResponse, ItemResult } from "@/lib/express/world/scoring";
import {
  advanceLevelSession,
  createLevelSession,
  isLastLevelStep,
  recordLevelPractice,
  restartLevelSession,
  type LevelSession,
} from "@/lib/express/world/session";
import {
  clearLevelDraft,
  completeLevelAttempt,
  recordWorldDestination,
  saveLevelDraft,
} from "@/lib/express/world/session-storage";
import { playWorldSound } from "@/lib/express/world/sound";
import { levelStars } from "@/lib/express/world/stars";
import type { CastMember, RegionWord } from "@/lib/express/world/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldNodeRecord } from "@/lib/storage/db.client";
import { ArtFrame, GeChanCompanion } from "../art";
import { WorldStepContent } from "./WorldStepContent";
import { cn } from "cn";

function canManualCheck(item: RegionItem | undefined, response: ItemResponse): boolean {
  if (!item) return false;
  if (item.type === "typed-pinyin") {
    return typeof response === "string" && response.trim().length > 0;
  }
  if (item.type === "scramble") {
    return Array.isArray(response) && response.length === item.tiles.length;
  }
  return false;
}

export function LevelPlayer({
  region,
  words,
  castById,
  planetId,
  order,
  levelIndex,
  lessonHref,
  soundEnabled,
  existingNode,
  initialStepIndex,
  className,
}: {
  region: RegionContent;
  words: Readonly<Record<string, RegionWord>>;
  castById: ReadonlyMap<string, CastMember>;
  planetId: string;
  order: number;
  levelIndex: number;
  lessonHref?: string | null;
  soundEnabled: boolean;
  existingNode?: WorldNodeRecord;
  initialStepIndex?: number;
  className?: string;
}) {
  const t = useT();
  const regionHref = worldHref({ kind: "region", planetId, order });
  const levelHref = worldHref({ kind: "level", planetId, order, index: levelIndex });

  const [session, setSession] = useState<LevelSession>(() =>
    createLevelSession({
      region,
      planetId,
      levelIndex,
      existingNode,
      initialStepIndex,
    }),
  );
  const [draftResponses, setDraftResponses] = useState<Record<string, ItemResponse>>({});

  useEffect(() => {
    if (session.completed) {
      clearLevelDraft(session.nodeId);
      return;
    }
    saveLevelDraft(session.nodeId, session.stepIndex, session.contentRevision);
    void recordWorldDestination({
      href: levelHref,
      label: session.title,
      position: session.stepIndex,
    });
  }, [session.completed, session.stepIndex, session.nodeId, session.contentRevision, session.title, levelHref]);

  const step = session.steps[session.stepIndex];
  const practiceItem = step?.kind === "practice" ? session.poolById.get(step.itemId) : undefined;
  const practiceRecord = step ? session.practiceResults[step.id] : undefined;
  const currentResponse = step ? (practiceRecord?.response ?? draftResponses[step.id]) : undefined;
  const currentResult = practiceRecord?.result ?? null;
  const isLast = isLastLevelStep(session);
  const requiresCheckButton =
    step?.kind === "practice" &&
    !currentResult &&
    (practiceItem?.type === "typed-pinyin" || practiceItem?.type === "scramble");

  function handlePracticeChange(response: ItemResponse) {
    if (!step) return;
    setDraftResponses((prev) => ({ ...prev, [step.id]: response }));
  }

  function handlePracticeCheck(response: ItemResponse, result: ItemResult) {
    if (!step || !practiceItem) return;
    const recorded = recordLevelPractice(session, step.id, practiceItem, response);
    setSession(recorded.session);
    // MatchPairsItem emits per-pair sound cues directly via onSound.
    if (practiceItem.type !== "match-pairs") {
      playWorldSound(result.correct ? "correct" : "wrong", soundEnabled);
    }
  }

  function handleManualCheck() {
    if (!step || !practiceItem) return;
    const recorded = recordLevelPractice(session, step.id, practiceItem, currentResponse);
    setSession(recorded.session);
    playWorldSound(recorded.result.correct ? "correct" : "wrong", soundEnabled);
  }

  function handleNextOrFinish() {
    const next = advanceLevelSession(session);
    setSession(next.session);
    if (next.finished) {
      playWorldSound("levelClear", soundEnabled);
      void completeLevelAttempt({
        id: next.session.nodeId,
        planetId,
        regionId: next.session.regionId,
        stars: levelStars(next.session.practiceResults),
      });
    }
  }

  function handlePrevious() {
    if (session.stepIndex <= 0) return;
    setSession((prev) => ({
      ...prev,
      stepIndex: prev.stepIndex - 1,
      completed: false,
    }));
  }

  function handleReplay() {
    clearLevelDraft(session.nodeId);
    setDraftResponses({});
    setSession((prev) => restartLevelSession(prev));
  }

  return (
    <div className={cn("world-player", className)} data-world-screen="level" data-completed={session.completed}>
      <header className="world-player-header">
        <Button asChild variant="ghost" size="icon">
          <Link href={regionHref} aria-label={t("Close level and return to region")}>
            <CloseIcon aria-hidden="true" />
          </Link>
        </Button>
        <div className="world-player-progress">
          <div className="world-player-progress-meta">
            <span className="truncate font-semibold text-foreground">{session.title}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {session.completed ? session.steps.length : session.stepIndex + 1} / {session.steps.length}
            </span>
          </div>
          <Progress
            tone="night"
            aria-label={t("Level progress")}
            value={session.completed ? session.steps.length : session.stepIndex + 1}
            max={session.steps.length}
            complete={session.completed}
          />
        </div>
      </header>

      {session.completed ? (
        <section className="world-player-stage justify-items-center text-center" aria-live="polite">
          <ArtFrame size="lg">
            <GeChanCompanion mood="cheer" />
          </ArtFrame>
          <div className="flex items-center gap-2.5">
            <Seal />
            <h1 className="m-0 text-(length:--type-title) font-bold">{t("Level complete")}</h1>
          </div>
          <p className="m-0 text-(length:--type-body) text-muted-foreground">
            {t("{title} · {count} steps finished", {
              title: session.title,
              count: session.steps.length,
            })}
          </p>
        </section>
      ) : (
        <section className="world-player-stage">
          {step?.kind === "practice" ? (
            <div className="flex justify-end">
              <ArtFrame size="sm">
                <GeChanCompanion mood={!currentResult ? "neutral" : currentResult.correct ? "cheer" : "worried"} />
              </ArtFrame>
            </div>
          ) : null}
          {step ? (
            <WorldStepContent
              step={step}
              poolById={session.poolById}
              words={words}
              castById={castById}
              lessonHref={lessonHref}
              practiceResponse={currentResponse}
              practiceResult={currentResult}
              onPracticeChange={handlePracticeChange}
              onPracticeCheck={handlePracticeCheck}
              onContinue={handleNextOrFinish}
              onSound={(effect) => playWorldSound(effect, soundEnabled)}
            />
          ) : null}
        </section>
      )}

      {session.completed ? (
        <footer className="world-player-footer">
          <Button variant="secondary" onClick={handleReplay}>
            {t("Replay")}
          </Button>
          <Button asChild className="world-player-primary-action">
            <Link href={regionHref}>{t("Back to region")}</Link>
          </Button>
        </footer>
      ) : !currentResult ? (
        <footer className="world-player-footer">
          <Button
            variant="secondary"
            disabled={session.stepIndex === 0}
            onClick={handlePrevious}
          >
            {t("Previous")}
          </Button>
          {step?.kind !== "practice" ? (
            <Button className="world-player-primary-action" onClick={handleNextOrFinish}>
              {isLast ? t("Finish level") : t("Next")}
            </Button>
          ) : requiresCheckButton ? (
            <Button
              className="world-player-primary-action"
              disabled={!canManualCheck(practiceItem, currentResponse)}
              onClick={handleManualCheck}
            >
              {t("Check")}
            </Button>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}
