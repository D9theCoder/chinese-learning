"use client";

import { useEffect, useState } from "react";
import { BossFx, type BossFxKind } from "@/components/express/world/art/boss-fx/BossFx";
import { BossShield } from "@/components/express/world/art/boss-shield/BossShield";
import { BossStill } from "@/components/express/world/cast/BossStill";
import { removeBossAnchor, setBossAnchor, setBossPainted, useBossPainted } from "@/components/express/world/stage/planet-anchors";
import { cn } from "cn";

export type BossReaction = { kind: BossFxKind; beat: number };
export type BossPoseName = "idle" | "defeated" | "triumphant";

/**
 * The boss on its stage: an optional shield ring around it (one segment per
 * question), the boss itself (or its shadow in a duel), and the reveal's
 * effect above. The boss is the 3D model, painted by the world stage at this
 * square (owner, 2026-11-26: richer bosses, in 3D); until the stage paints
 * it, and without WebGL, the square shows the boss's still. The square itself
 * jolts and dodges on the reveal's beats, and the 3D boss follows it.
 * Everything here is a function of its props, so the fight can show the
 * shield's crack count and nothing else, and the reveal can play back
 * outcomes it was given only after the paper is submitted. Decorative: the
 * fight's progress and the outcome are text.
 */
export function BossStage({
  planetId,
  shadow = false,
  pose = "idle",
  shield,
  reaction = null,
  className,
}: {
  planetId: string;
  shadow?: boolean;
  pose?: BossPoseName;
  shield?: { count: number; cracked: number; fresh: number | null; broken: boolean };
  reaction?: BossReaction | null;
  className?: string;
}) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const painted = useBossPainted(anchor);

  useEffect(() => {
    if (anchor) setBossAnchor(anchor, { planetId, shadow, pose });
  }, [anchor, planetId, shadow, pose]);
  useEffect(() => {
    if (!anchor) return;
    return () => {
      removeBossAnchor(anchor);
      setBossPainted(anchor, false);
    };
  }, [anchor]);

  return (
    <div
      data-boss-stage=""
      data-shadow={shadow ? "" : undefined}
      data-boss-art={shadow ? undefined : "hsk-1"}
      data-boss-shadow={shadow ? "hsk-1" : undefined}
      data-state={pose}
      data-painted={painted ? "" : undefined}
      className={cn("relative aspect-square", className)}
    >
      {shield ? <BossShield {...shield} className="absolute inset-0 size-full" /> : null}
      <div
        ref={setAnchor}
        className="boss-react absolute inset-0"
        data-react={reaction?.kind}
        data-beat={reaction ? reaction.beat % 2 : undefined}
      >
        {painted ? null : (
          <BossStill
            marked={false}
            state={shadow ? "shadow" : pose === "defeated" ? "defeated" : "active"}
            className="absolute top-[12.5%] left-[12.5%] size-[75%]"
          />
        )}
      </div>
      {reaction ? <BossFx key={reaction.beat} kind={reaction.kind} className="absolute inset-0 size-full" /> : null}
    </div>
  );
}
