"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/layout/Icon";
import { Progress } from "@/components/ui/progress";
import { WorldBackButton, WorldButton, WorldLink } from "@/components/express/world/ui/controls";
import { Stars } from "@/components/express/world/ui/Stars";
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
import { levelStars, missesIn, moodForStars } from "@/lib/express/world/stars";
import type { CastMember, RegionWord } from "@/lib/express/world/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import type { WorldNodeRecord } from "@/lib/storage/db.client";
import { GeChanSprite } from "../art/ge-chan/GeChanSprite";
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
  initialMisses,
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
  initialMisses?: number;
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
      initialMisses,
    }),
  );
  const misses = session.priorMisses + missesIn(session.practiceResults);
  const [draftResponses, setDraftResponses] = useState<Record<string, ItemResponse>>({});

  useEffect(() => {
    if (session.completed) {
      clearLevelDraft(session.nodeId);
      return;
    }
    saveLevelDraft(session.nodeId, session.stepIndex, session.contentRevision, misses);
    void recordWorldDestination({
      href: levelHref,
      label: session.title,
      position: session.stepIndex,
    });
  }, [session.completed, session.stepIndex, session.nodeId, session.contentRevision, session.title, levelHref, misses]);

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
        stars: levelStars(next.session.practiceResults, next.session.priorMisses),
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

  const earned = session.completed ? levelStars(session.practiceResults, session.priorMisses) : null;
  const earnedLine =
    earned === 3 ? t("A perfect run. Three stars!") : earned === 2 ? t("Just one miss. Two stars.") : t("Finished. Replay for more stars.");
  const mood = !currentResult ? "neutral" : currentResult.correct ? "cheer" : "worried";

  return (
    <div className={cn("world-player", className)} data-world-screen="level" data-completed={session.completed}>
      <header className="world-player-header">
        <WorldBackButton href={regionHref} leave label={t("Close level and return to region")} />
        <div className="world-player-progress">
          <div className="world-player-progress-meta">
            {session.completed ? (
              <span className="truncate font-semibold text-foreground">{session.title}</span>
            ) : (
              <h1 className="m-0 truncate text-(length:--type-label) font-semibold text-foreground">{session.title}</h1>
            )}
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

      {session.completed && earned ? (
        <section className="world-player-stage justify-items-center text-center" aria-live="polite" data-stars={earned}>
          <GeChanSprite ground="night" mood={moodForStars(earned)} className="aspect-[2/3] h-[clamp(150px,30dvh,260px)] w-auto" />
          <h1 className="m-0 text-(length:--type-title) font-bold">{t("Level complete")}</h1>
          <Stars earned={earned} size={32} className="gap-1.5" />
          <p className="m-0 text-(length:--type-body) text-muted-foreground">
            <span className="sr-only">{t("{count} of 3 stars. ", { count: earned })}</span>
            {earnedLine}
          </p>
        </section>
      ) : (
        <section className="world-player-stage">
          {step ? (
            <div className={cn(step.kind === "practice" && "grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-1")}>
              {step.kind === "practice" ? (
                <GeChanSprite ground="night" mood={mood} className="aspect-[2/3] h-24 w-auto md:h-36" />
              ) : null}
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
            </div>
          ) : null}
        </section>
      )}

      {session.completed ? (
        <footer className="world-player-footer">
          <WorldButton tone="night" size="large" onClick={handleReplay}>
            {t("Replay")}
          </WorldButton>
          <WorldLink href={regionHref} tone="paper" size="large" className="world-player-primary-action" transitionTypes={["world-out"]}>
            {t("Back to region")}
          </WorldLink>
        </footer>
      ) : !currentResult ? (
        <footer className="world-player-footer">
          <WorldButton tone="night" size="icon" aria-label={t("Previous")} disabled={session.stepIndex === 0} onClick={handlePrevious}>
            <Icon name="previous" />
          </WorldButton>
          {step?.kind !== "practice" ? (
            <WorldButton tone="paper" size="large" className="world-player-primary-action" onClick={handleNextOrFinish}>
              {isLast ? t("Finish level") : t("Next")}
            </WorldButton>
          ) : requiresCheckButton ? (
            <WorldButton
              tone="paper"
              size="large"
              className="world-player-primary-action"
              disabled={!canManualCheck(practiceItem, currentResponse)}
              onClick={handleManualCheck}
            >
              {t("Check")}
            </WorldButton>
          ) : null}
        </footer>
      ) : null}
    </div>
  );
}
