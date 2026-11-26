import Image from "next/image";
import { cn } from "cn";

export type BossStillState = "active" | "defeated" | "shadow";

const files: Record<BossStillState, string> = {
  active: "boss-hsk1",
  defeated: "boss-hsk1-defeated",
  shadow: "boss-hsk1-shadow",
};

/**
 * The region boss as a still rendered from its 3D model
 * (`scripts/art/render_cast_stills.py`): fierce, redeemed once beaten, or the
 * ink-violet shadow it sends to duels. Regions share their planet's boss and
 * only HSK 1 has one yet, so every planet shows it. Decorative: the boss's
 * name and status are text beside it. The shadow is not `data-boss-art`, so
 * tests tell it from the boss; `marked={false}` leaves the markers to a
 * container that carries them (`BossStage`).
 */
export function BossStill({
  state = "active",
  marked = true,
  className,
}: {
  state?: BossStillState;
  marked?: boolean;
  className?: string;
}) {
  return (
    <Image
      src={`/world/cast/${files[state]}.webp`}
      width={640}
      height={640}
      alt=""
      unoptimized
      draggable={false}
      data-boss-art={marked && state !== "shadow" ? "hsk-1" : undefined}
      data-boss-shadow={marked && state === "shadow" ? "hsk-1" : undefined}
      data-state={marked ? state : undefined}
      data-boss-still={state}
      className={cn("block select-none object-contain", className)}
    />
  );
}
