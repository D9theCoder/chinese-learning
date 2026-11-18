"use client";

import { useEffect, useRef, useState } from "react";
import { GeChanSprite } from "@/components/express/world/art/ge-chan/GeChanSprite";
import { WorldButton } from "@/components/express/world/ui/controls";
import { Starfield } from "@/components/express/world/ui/Starfield";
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
 * a time on the night ground; Next moves on, Skip leaves. Speakers other than
 * Ge-chan have no drawn sprite, so they appear as a named line.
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

  function finish() {
    markSeen(planetId);
    onDone();
  }

  if (!line) return null;
  const isGeChan = line.speaker === "ge-chan";

  return (
    <section aria-label={t("Arrival")} className="relative flex flex-1 flex-col overflow-hidden bg-night-deep text-on-night">
      <h1 className="sr-only">{title}</h1>
      <Starfield className="absolute inset-0 size-full" />
      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-6">
        {isGeChan ? (
          <GeChanSprite ground="night" mood="neutral" className="aspect-[2/3] h-[clamp(150px,30dvh,260px)] w-auto" />
        ) : null}
        <div className="grid max-w-md gap-2 text-center" aria-live="polite">
          <p className="m-0 text-(length:--type-label) font-semibold text-on-night-muted">{line.name}</p>
          <p className="m-0 rounded-2xl bg-on-night px-4 py-3.5 text-(length:--type-body) leading-snug text-night">{line.text}</p>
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
