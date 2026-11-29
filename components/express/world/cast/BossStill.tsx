import Image from "next/image";
import { bossArt, paintedPlanets, type BossArt } from "@/lib/express/world/art";
import { cn } from "cn";

export type BossStillState = "active" | "defeated" | "shadow";

const painted: Record<BossStillState, BossArt> = { active: "boss", defeated: "boss-calm", shadow: "boss-shadow" };

/**
 * A chapter's boss as a still: fierce, calm once beaten, or the ink-violet
 * shadow it sends to duels. Each chapter has its own painted boss (owner,
 * 2026-11-29); a planet without painted art yet shows the Gate Lantern.
 * Decorative: the boss's name and status are text beside it. The shadow is not
 * `data-boss-art`, so tests tell it from the boss; `marked={false}` leaves the
 * markers to a container that carries them (`BossStage`).
 */
export function BossStill({
  planetId = "hsk-1",
  chapter = "r01",
  state = "active",
  marked = true,
  className,
}: {
  planetId?: string;
  chapter?: string;
  state?: BossStillState;
  marked?: boolean;
  className?: string;
}) {
  const planet = paintedPlanets.has(planetId) ? planetId : "hsk-1";
  return (
    <Image
      src={bossArt(planet, planet === planetId ? chapter : "r01", painted[state])}
      width={640}
      height={640}
      alt=""
      unoptimized
      draggable={false}
      data-boss-art={marked && state !== "shadow" ? planetId : undefined}
      data-boss-shadow={marked && state === "shadow" ? planetId : undefined}
      data-state={marked ? state : undefined}
      data-boss-still={state}
      className={cn("block select-none object-contain", className)}
    />
  );
}
