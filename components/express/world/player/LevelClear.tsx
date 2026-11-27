"use client";
import type { CSSProperties } from "react";
import { Confetti } from "@/components/writing/Confetti";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { STAR_PATH } from "@/components/express/world/ui/Stars";
import { geChanForClear } from "@/lib/express/world/ge-chan-pose";
import { MAX_STARS, moodForStars, type Stars } from "@/lib/express/world/stars";
import { useT } from "@/lib/i18n/LanguageProvider";

/**
 * The end of a level (owner, 2026-11-26: "add extra effect for completing the
 * stage"): Ge-chan cheers in front of a slow gold sunburst, the earned stars
 * land one after another with a ring of light, and confetti follows (cannons
 * for a perfect run). Under reduced motion or Celebrations off the screen
 * shows its resting picture: Ge-chan, the stars and the line, no rays.
 */
export function LevelClear({ earned, line }: { earned: Stars; line: string }) {
  const t = useT();
  return (
    <section className="world-player-stage world-clear justify-items-center text-center" aria-live="polite" data-stars={earned}>
      <div className="world-clear-hero">
        <span className="world-clear-rays" aria-hidden="true" />
        <CastFigure
          castId="ge-chan"
          mood={moodForStars(earned)}
          live={geChanForClear(earned)}
          className="world-clear-figure"
          priority
        />
      </div>
      <div className="world-plate grid justify-items-center gap-2">
        <h1 className="world-clear-title m-0 text-(length:--type-title) font-bold">{t("Level complete")}</h1>
        <span className="world-clear-stars" aria-hidden="true">
          {Array.from({ length: MAX_STARS }, (_, index) => (
            <span
              key={index}
              className="world-clear-star"
              data-earned={index < earned ? "" : undefined}
              style={{ "--star": index } as CSSProperties}
            >
              <svg viewBox="0 0 24 24" width="44" height="44">
                <path
                  d={STAR_PATH}
                  fill={index < earned ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth={index < earned ? 0 : 1.6}
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          ))}
        </span>
        <p className="world-clear-line m-0 text-(length:--type-body) text-muted-foreground">
          <span className="sr-only">{t("{count} of 3 stars. ", { count: earned })}</span>
          {line}
        </p>
      </div>
      <Confetti tier={earned === MAX_STARS ? "cannons" : "pop"} />
    </section>
  );
}
