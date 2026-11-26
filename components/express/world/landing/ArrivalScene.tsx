"use client";

import { useEffect, useRef, useState } from "react";
import { CastFigure, hasCastFigure } from "@/components/express/world/cast/CastFigure";
import { setStreetOverride } from "@/components/express/world/stage/planet-anchors";
import { WorldButton } from "@/components/express/world/ui/controls";
import { useT } from "@/lib/i18n/LanguageProvider";

export type ArrivalLine = { speaker: string; name: string; text: string };

const seenKey = (planetId: string) => `express-arrival-seen:${planetId}`;

export function arrivalSeen(planetId: string): boolean {
  try {
    return window.localStorage.getItem(seenKey(planetId)) === "1";
  } catch {
    return false;
  }
}

function markSeen(planetId: string) {
  try {
    window.localStorage.setItem(seenKey(planetId), "1");
  } catch {
    /* A remembered convenience only. */
  }
}

/**
 * The planet's arrival scene: a few lines between Ge-chan and the people of the
 * planet, shown once on the learner's first visit, before any level. One line at
 * a time; Next moves on, Skip leaves. Each speaker with a figure (Ge-chan,
 * Xiao Deng, A-zhu) stands above their line; anyone else is a named line.
 */
export function ArrivalScene({ planetId, title, lines, onDone }: { planetId: string; title: string; lines: readonly ArrivalLine[]; onDone: () => void }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  const line = lines[index];
  const last = index >= lines.length - 1;

  useEffect(() => {
    next.current?.focus();
  }, [index]);

  // Ge-chan has just landed: the scene plays in the planet's town, not in orbit.
  useEffect(() => {
    setStreetOverride(planetId);
    return () => setStreetOverride(null);
  }, [planetId]);

  function finish() {
    markSeen(planetId);
    onDone();
  }

  if (!line) return null;

  return (
    <section aria-label={t("Arrival")} className="relative flex flex-1 flex-col overflow-hidden text-on-night">
      <h1 className="sr-only">{title}</h1>
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6">
        {hasCastFigure(line.speaker) ? (
          <CastFigure key={line.speaker} castId={line.speaker} priority className="h-[clamp(150px,30dvh,260px)] w-auto" />
        ) : null}
        {/* The speaker's name sits in the bubble: over the lit street a bare label would vanish. */}
        <div className="grid max-w-md gap-0.5 rounded-2xl bg-on-night px-4 py-3.5 text-center text-night shadow-lg" aria-live="polite">
          <p className="m-0 text-(length:--type-label) font-semibold text-night/70">{line.name}</p>
          <p className="m-0 text-(length:--type-body) leading-snug">{line.text}</p>
        </div>
      </div>
      <div className="relative z-10 mx-auto grid w-full max-w-md gap-2.5 p-4 pb-6">
        <WorldButton ref={next} tone="paper" size="large" onClick={() => (last ? finish() : setIndex(index + 1))}>
          {last ? t("Begin") : t("Next")}
        </WorldButton>
        {!last ? (
          <WorldButton tone="night" onClick={finish}>
            {t("Skip the scene")}
          </WorldButton>
        ) : null}
      </div>
    </section>
  );
}
