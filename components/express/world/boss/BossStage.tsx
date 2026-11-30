"use client";

import { useEffect, useState } from "react";
import { BossStill } from "@/components/express/world/cast/BossStill";
import { removeBossAnchor, setBossAnchor, setBossPainted, useBossPainted } from "@/components/express/world/stage/planet-anchors";
import { cn } from "cn";

export type BossReaction = { kind: "hit" | "partial" | "miss"; beat: number };
export type BossPoseName = "idle" | "defeated" | "triumphant";

/**
 * The boss on its stage: the boss itself (or its shadow in a duel), its
 * talisman shield on a paper (one card per question, burned as each question
 * is left) and the reveal's beats. The world stage paints it at this square,
 * the boss's paintings on two flat boards under cards and sparks drawn by
 * three.js (`stage/boss.ts`, `stage/boss-fx3d.ts`): in the intro the cards form, a hit
 * slashes and knocks the boss back, a whiff swishes past as it dodges. Until
 * the stage paints it, and without WebGL, the square shows the boss's still,
 * which jolts and dodges on the beats instead (`boss-stage.css`). Everything
 * here is a function of its props, so the fight can show the shield's burn
 * count and nothing else, and the reveal can play back outcomes it was given
 * only after the paper is submitted. Decorative: the fight's progress and the
 * outcome are text.
 */
export function BossStage({
  planetId,
  chapter = "r01",
  shadow = false,
  pose = "idle",
  shield,
  intro = false,
  reaction = null,
  className,
}: {
  planetId: string;
  /** The chapter whose boss this is, `r01` to `r15`. */
  chapter?: string;
  shadow?: boolean;
  pose?: BossPoseName;
  /** One card per question; the first `cracked` are burned. */
  shield?: { count: number; cracked: number };
  /** The paper's intro: the cards form around the boss. */
  intro?: boolean;
  reaction?: BossReaction | null;
  className?: string;
}) {
  const [anchor, setAnchor] = useState<HTMLDivElement | null>(null);
  const painted = useBossPainted(anchor);
  const count = shield?.count ?? 0;
  const cracked = shield?.cracked ?? 0;
  const reactionKind = reaction?.kind ?? null;
  const beat = reaction?.beat ?? null;

  useEffect(() => {
    if (!anchor) return;
    setBossAnchor(anchor, {
      planetId,
      chapter,
      shadow,
      pose,
      shield: count > 0 ? { count, cracked } : null,
      intro,
      reaction: reactionKind !== null && beat !== null ? { kind: reactionKind, beat } : null,
    });
  }, [anchor, planetId, chapter, shadow, pose, count, cracked, intro, reactionKind, beat]);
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
      data-boss-art={shadow ? undefined : planetId}
      data-boss-shadow={shadow ? planetId : undefined}
      data-state={pose}
      data-painted={painted ? "" : undefined}
      className={cn("relative aspect-square", className)}
    >
      <div
        ref={setAnchor}
        className="boss-react absolute inset-0"
        data-react={reaction?.kind}
        data-beat={reaction ? reaction.beat % 2 : undefined}
      >
        {painted ? null : (
          <BossStill
            planetId={planetId}
            chapter={chapter}
            marked={false}
            state={shadow ? "shadow" : pose === "defeated" ? "defeated" : "active"}
            className="absolute top-[12.5%] left-[12.5%] size-[75%]"
          />
        )}
      </div>
    </div>
  );
}
