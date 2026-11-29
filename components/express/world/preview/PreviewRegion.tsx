"use client";

import { useMemo } from "react";
import { Trail } from "@/components/express/world/region/Trail";
import { WorldBackButton } from "@/components/express/world/ui/controls";
import { worldHref } from "@/lib/express/routes";
import { regionId } from "@/lib/express/world/planets";
import { previewChapter, previewProgress } from "@/lib/express/world/preview";
import { buildTrail } from "@/lib/express/world/trail";
import { useT } from "@/lib/i18n/LanguageProvider";

/** A preview chapter: its painted trail with every stop open to look at. */
export function PreviewRegion({ planetId, order }: { planetId: string; order: number }) {
  const t = useT();
  const chapter = previewChapter(planetId, order);

  const trail = useMemo(() => {
    if (!chapter) return null;
    const built = buildTrail({ planetId, order, progress: previewProgress(planetId, order), levelTitles: new Map(), session: null, bossName: chapter.boss, t });
    // Nothing can be passed or failed yet, so no stop carries a score or a condition.
    return { ...built, stops: built.stops.map((stop) => ({ ...stop, note: stop.kind === "boss" ? t("Lessons coming later") : null })) };
  }, [chapter, planetId, order, t]);

  if (!chapter || !trail) return null;

  return (
    <div className="relative flex-1 overflow-hidden text-on-night" data-planet={planetId}>
      <div className="absolute inset-0 flex min-h-0 flex-col">
        <header className="relative z-10 flex items-center gap-3 p-4 md:px-8 md:pt-6">
          <WorldBackButton href={worldHref({ kind: "planet", planetId })} label={t("Back to the planet")} />
          <div className="min-w-0">
            <h1 className="m-0 truncate text-(length:--type-title) font-[650] tracking-tight">{chapter.title}</h1>
            <p className="m-0 mt-0.5 text-(length:--type-label) text-on-night-muted">{t("Lessons coming later")}</p>
          </div>
        </header>
        <Trail trail={trail} planetId={planetId} regionKey={regionId(planetId, order)} />
      </div>
    </div>
  );
}
