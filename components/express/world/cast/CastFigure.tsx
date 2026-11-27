"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "cn";
import type { GeChanExpression } from "@/lib/express/world/ge-chan-pose";
import {
  removeFigureAnchor,
  setFigureAnchor,
  setFigurePainted,
  useFigurePainted,
} from "@/components/express/world/stage/planet-anchors";

/**
 * The cast as stills (`public/world/cast/`): Ge-chan's 2D stills and layered
 * puppet are packed from generated Honkai-chibi illustrations
 * (`scripts/art/pack_ge_chan_puppet.py`), while other cast stills are rendered
 * in Blender (`scripts/art/render_cast_stills.py`); per-still provenance lives
 * in docs/kanban/active/express-living-worlds-26-11-2026/provenance/cast/.
 * `bust` is head and shoulders (chat bubbles), `full` the standing figure
 * (tips, the player, celebrations). When `live` is given for Ge-chan, the
 * element also registers as a world-stage figure anchor so the one WebGL canvas
 * paints her live animated 2D puppet here, keeping the still visible until
 * painted and whenever WebGL is unavailable.
 */
const figures: Record<string, { full: [number, number]; bust: [number, number] }> = {
  "ge-chan": { full: [303, 520], bust: [303, 318] },
  "a-zhu": { full: [280, 520], bust: [280, 294] },
  "xiao-deng": { full: [360, 384], bust: [360, 378] },
};

const moodStills: Readonly<Record<string, Partial<Record<CastMood, string>>>> = {
  "ge-chan": {
    cheer: "/world/cast/ge-chan-full-cheer.webp",
    worried: "/world/cast/ge-chan-full-worried.webp",
  },
};

export function hasCastFigure(castId: string | null | undefined): castId is string {
  return Boolean(castId && figures[castId]);
}

export type CastMood = "neutral" | "cheer" | "worried";

export function CastFigure({
  castId,
  variant = "full",
  mood = "neutral",
  live,
  className,
  priority = false,
}: {
  castId: string;
  variant?: "full" | "bust";
  /** Mood drives both the Ge-chan fallback still and 2D CSS motion when not 3D-painted. */
  mood?: CastMood;
  /** Optional live 3D expression painted by the world stage's figure layer. */
  live?: GeChanExpression;
  className?: string;
  priority?: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLSpanElement | null>(null);
  const canLive = Boolean(live && castId === "ge-chan" && variant === "full");
  const painted = useFigurePainted(canLive ? anchor : null);

  const liveClip = live?.clip;
  const liveEyes = live?.eyes;
  const liveMouth = live?.mouth;
  const liveBlink = live?.blink;
  const liveTalk = live?.talk;

  useEffect(() => {
    if (!anchor || !canLive || !liveClip || !liveEyes || !liveMouth) return;
    setFigureAnchor(anchor, {
      castId: "ge-chan",
      clip: liveClip,
      eyes: liveEyes,
      mouth: liveMouth,
      blink: liveBlink,
      talk: liveTalk,
    });
  }, [anchor, canLive, liveClip, liveEyes, liveMouth, liveBlink, liveTalk]);

  useEffect(() => {
    if (!anchor || !canLive) return;
    return () => {
      removeFigureAnchor(anchor);
      setFigurePainted(anchor, false);
    };
  }, [anchor, canLive]);

  const size = figures[castId]?.[variant];
  if (!size) return null;
  const src =
    (variant === "full" && moodStills[castId]?.[mood]) ||
    `/world/cast/${castId}-${variant}.webp`;

  return (
    <span
      ref={canLive ? setAnchor : undefined}
      className={cn("world-cast-figure", className)}
      data-cast={castId}
      data-mood={mood}
      data-variant={variant}
      data-painted={painted ? "" : undefined}
      // The figure keeps its picture's shape before the image loads, so an
      // absolutely placed figure never collapses to zero width (and a lazy
      // image that never intersects never loads).
      style={{ aspectRatio: `${size[0]} / ${size[1]}` }}
    >
      {painted ? null : (
        <Image
          src={src}
          width={size[0]}
          height={size[1]}
          alt=""
          unoptimized
          priority={priority}
          draggable={false}
          className="block size-full select-none"
        />
      )}
    </span>
  );
}
