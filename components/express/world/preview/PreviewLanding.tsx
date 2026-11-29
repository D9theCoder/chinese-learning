"use client";

import { useMemo } from "react";
import { ChevronRightIcon } from "@/components/icons";
import { useResource } from "@/components/express/use-resource";
import { PlanetStill } from "@/components/express/world/art/PlanetGlobe";
import { ProvinceMap } from "@/components/express/world/landing/ProvinceMap";
import { STAR_CHART_HREF } from "@/components/express/world/landing/Landing";
import { WorldLink } from "@/components/express/world/ui/controls";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { PlanetsMapResponse } from "@/lib/express/types";
import type { LandingRegion } from "@/lib/express/world/landing";
import { regionId } from "@/lib/express/world/planets";
import { previewChapters } from "@/lib/express/world/preview";
import { useT } from "@/lib/i18n/LanguageProvider";

/**
 * A preview planet's map: its 15 chapters, all open to look around, with no
 * progress and no lessons yet.
 */
export function PreviewLanding({ planetId, title }: { planetId: string; title: string }) {
  const t = useT();
  const planets = useResource<PlanetsMapResponse>(expressUrl({ kind: "planets" }));
  const name = planets.value?.data.planets.find((planet) => planet.id === planetId)?.title ?? title;

  const regions = useMemo<LandingRegion[]>(
    () =>
      previewChapters(planetId).map((chapter, index) => ({
        order: index + 1,
        id: regionId(planetId, index + 1),
        title: chapter.title,
        hook: null,
        href: worldHref({ kind: "region", planetId, order: index + 1 }),
        state: index === 0 ? "current" : "lit",
        progress: null,
      })),
    [planetId],
  );
  const first = regions[0];

  return (
    <div className="relative flex-1 overflow-hidden text-on-night" data-planet={planetId}>
      <h1 className="sr-only">{name}</h1>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 md:px-8 md:pt-6">
        <div className="pointer-events-auto flex min-w-0 flex-col items-start gap-1.5">
          <WorldLink
            href={STAR_CHART_HREF}
            transitionTypes={["world-out"]}
            aria-label={t("{title}, open the star chart", { title: name })}
            className="h-auto min-h-11 max-w-full justify-start gap-2 py-1 pr-3 pl-1 text-(length:--type-label) whitespace-nowrap md:text-(length:--type-body)"
          >
            <PlanetStill planetId={planetId} className="size-9 shrink-0" />
            <span className="min-w-0 truncate">{name}</span>
            <ChevronRightIcon size={16} aria-hidden="true" className="rotate-90" />
          </WorldLink>
          <p className="m-0 ml-1 text-(length:--type-label) text-on-night-muted">{t("Lessons coming later")}</p>
        </div>
      </header>

      <ProvinceMap planetId={planetId} regions={regions} preview />

      {first ? (
        <div data-landing-bottom="" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex px-4 pb-4 md:inset-x-auto md:left-1/2 md:w-[min(560px,100%)] md:-translate-x-1/2 lg:left-[max(1rem,calc(100%-588px))] lg:w-[520px] lg:translate-x-0 lg:pb-10">
          <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-3 pb-1">
            <p className="relative m-0 rounded-2xl bg-on-night px-3.5 py-3 text-(length:--type-label) leading-snug text-night md:text-(length:--type-body)">
              {t("This world has no lessons yet. Look around; they are coming later.")}
            </p>
            <WorldLink href={first.href} tone="paper" className="h-auto min-h-14 w-full justify-between px-4 py-2.5 text-left">
              <span className="min-w-0 truncate">{t("Explore {title}", { title: first.title })}</span>
              <ChevronRightIcon size={18} aria-hidden="true" />
            </WorldLink>
          </div>
        </div>
      ) : null}
    </div>
  );
}
