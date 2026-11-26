import Image from "next/image";
import { cn } from "cn";

/**
 * The cast as pictures: 3D-style chibi stills (`public/world/cast/`) cut from
 * the co-worker's generated turnarounds, kept over Blender renders of the
 * models because they read better at these sizes; their provenance is in
 * docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast/.
 * `bust` is head and shoulders (chat bubbles), `full` the standing figure
 * (tips, the player, celebrations).
 */
const figures: Record<string, { full: [number, number]; bust: [number, number] }> = {
  "ge-chan": { full: [303, 520], bust: [303, 318] },
  "a-zhu": { full: [280, 520], bust: [280, 294] },
  "xiao-deng": { full: [360, 384], bust: [360, 378] },
};

export function hasCastFigure(castId: string | null | undefined): castId is string {
  return Boolean(castId && figures[castId]);
}

export type CastMood = "neutral" | "cheer" | "worried";

export function CastFigure({
  castId,
  variant = "full",
  mood = "neutral",
  className,
  priority = false,
}: {
  castId: string;
  variant?: "full" | "bust";
  /** Played as motion (a hop, a flinch); the picture itself stays the same. */
  mood?: CastMood;
  className?: string;
  priority?: boolean;
}) {
  const size = figures[castId]?.[variant];
  if (!size) return null;
  return (
    <span
      className={cn("world-cast-figure", className)}
      data-cast={castId}
      data-mood={mood}
      data-variant={variant}
      // The figure keeps its picture's shape before the image loads, so an
      // absolutely placed figure never collapses to zero width (and a lazy
      // image that never intersects never loads).
      style={{ aspectRatio: `${size[0]} / ${size[1]}` }}
    >
      <Image
        src={`/world/cast/${castId}-${variant}.webp`}
        width={size[0]}
        height={size[1]}
        alt=""
        unoptimized
        priority={priority}
        draggable={false}
        className="block size-full select-none"
      />
    </span>
  );
}
