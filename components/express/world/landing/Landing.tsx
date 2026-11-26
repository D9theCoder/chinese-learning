"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/layout/Icon";
import { ChevronRightIcon } from "@/components/icons";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { PlanetGlobe, PlanetStill } from "@/components/express/world/art/PlanetGlobe";
import { WorldButton, WorldLink } from "@/components/express/world/ui/controls";
import { parseWorldNodeId, useArrival, useStoredProgress } from "@/components/express/world/world-helpers";
import { useResource } from "@/components/express/use-resource";
import { expressUrl } from "@/lib/express/routes";
import type { PlanetsMapResponse } from "@/lib/express/types";
import { buildLanding, type ContinueTarget } from "@/lib/express/world/landing";
import { isPlanetOpen } from "@/lib/express/world/progress";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { ArrivalScene, arrivalSeen } from "./ArrivalScene";
import { Constellation } from "./Constellation";

export const STAR_CHART_HREF = "/express/chart";

const ground = "relative flex-1 overflow-hidden text-on-night";

/**
 * The planet landing (`/express`): the planet's horizon fills the lower screen,
 * its regions are the lantern stars of a constellation above it, and Ge-chan
 * stands by one big Continue. Only the planet chip, Word list and Grammar sit
 * in the corners (docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md §3).
 */
export function Landing({ planetId }: { planetId: string }) {
  const t = useT();
  const resource = useResource<PlanetsMapResponse>(expressUrl({ kind: "planets" }));
  const data = resource.value?.data;
  const planet = data
    ? (data.planets.find((entry) => entry.id === planetId && isPlanetOpen(entry)) ?? data.planets.find(isPlanetOpen) ?? null)
    : null;

  const stored = useStoredProgress(planet?.id ?? null);

  const landing = useMemo(() => {
    if (!data || !planet || !stored) return null;
    const summaries = planet.regions.flatMap((region) => (data.regionSummaries[region.id] ? [data.regionSummaries[region.id]] : []));
    return buildLanding(planet.id, summaries, stored.rows, stored.session, parseWorldNodeId);
  }, [data, planet, stored]);
  const arrive = useArrival(Boolean(landing));

  // The arrival scene: once, on the first visit, before any progress on the planet.
  // The page renders only after the planet data has loaded in the browser, so reading the seen flag here is safe.
  const [arrivalLeft, setArrivalLeft] = useState(false);
  const arrival = data && planet
    ? (planet.regions.map((region) => data.regionSummaries[region.id]?.arrival).find((lines) => lines && lines.length > 0) ?? null)
    : null;
  const fresh = Boolean(stored && stored.rows.length === 0 && !stored.session);

  if (resource.error) {
    return (
      <div className={ground} data-planet={planetId}>
        <div className="relative grid max-w-sm gap-4 p-6">
          <h1 className="m-0 text-(length:--type-headline)">{t("The star chart did not load")}</h1>
          <p className="m-0 text-on-night-muted">{t(resource.error)}</p>
          <WorldButton tone="paper" onClick={resource.retry} className="w-fit">
            {t("Retry")}
          </WorldButton>
        </div>
      </div>
    );
  }

  if (!planet || !landing) {
    return (
      <div className={ground} data-planet={planetId} role="status" aria-label={t("Loading star chart")}>
      </div>
    );
  }

  if (arrival && fresh && !arrivalLeft && !arrivalSeen(planet.id)) {
    return <ArrivalScene planetId={planet.id} title={planet.title} lines={arrival} onDone={() => setArrivalLeft(true)} />;
  }

  const allLit = landing.total > 0 && landing.litCount === landing.total;
  const line = allLit
    ? t("Every lantern on {planet} is lit!", { planet: planet.title })
    : (landing.current?.hook ?? t("Pick a lantern and we start."));

  return (
    <div className={cn(ground, arrive)} data-planet={planet.id}>
      <h1 className="sr-only">{planet.title}</h1>

      {/* The planet itself, a 3D globe cropped by the screen edges (painted by the world stage). */}
      <PlanetGlobe
        planetId={planet.id}
        hero
        className="pointer-events-none absolute top-[66%] left-1/2 aspect-square w-[150vw] max-w-none -translate-x-1/2 lg:top-[42%] lg:left-[52%] lg:w-[min(820px,62vw)] lg:translate-x-0"
      />

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 p-4 md:px-8 md:pt-6">
        <div className="pointer-events-auto flex min-w-0 flex-col items-start gap-1.5">
          <WorldLink
            href={STAR_CHART_HREF}
            transitionTypes={["world-out"]}
            aria-label={t("{title}, open the star chart", { title: planet.title })}
            className="h-auto min-h-11 justify-start gap-2 py-1 pr-3 pl-1 text-(length:--type-label) max-w-full whitespace-nowrap md:text-(length:--type-body)"
          >
            <PlanetStill planetId={planet.id} className="size-9 shrink-0" />
            <span className="min-w-0 truncate">{planet.title}</span>
            <ChevronRightIcon size={16} aria-hidden="true" className="rotate-90" />
          </WorldLink>
          <p className="m-0 ml-1 text-(length:--type-label) text-on-night-muted">
            {t("{lit} of {total} lanterns lit", { lit: landing.litCount, total: landing.total })}
          </p>
        </div>
        <div className="pointer-events-auto flex shrink-0 gap-2">
          <WorldLink href="/express/words" aria-label={t("Word list")} className="size-11 p-0 md:size-auto md:px-3.5">
            <Icon name="wordlist" size={20} />
            <span className="hidden md:inline">{t("Word list")}</span>
          </WorldLink>
          <WorldLink href="/express/grammar" aria-label={t("Grammar")} className="size-11 p-0 md:size-auto md:px-3.5">
            <Icon name="grammar" size={20} />
            <span className="hidden md:inline">{t("Grammar")}</span>
          </WorldLink>
        </div>
      </header>

      <div data-landing-bottom="" className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex items-end gap-1 px-4 pb-4 md:inset-x-auto md:left-1/2 md:w-[min(560px,100%)] md:-translate-x-1/2 lg:left-[max(1rem,calc(100%-588px))] lg:w-[520px] lg:translate-x-0 lg:pb-10">
        <CastFigure castId="ge-chan" mood={allLit ? "cheer" : "neutral"} priority className="-mb-1 h-[clamp(132px,21dvh,177px)] w-auto shrink-0 lg:h-[210px]" />
        <div className="pointer-events-auto flex min-w-0 flex-1 flex-col gap-3 pb-1">
          <p className="relative m-0 rounded-2xl bg-on-night px-3.5 py-3 text-(length:--type-label) leading-snug text-night max-xs:text-(length:--type-micro) before:absolute before:bottom-5 before:-left-1.5 before:size-3 before:rotate-45 before:bg-on-night md:text-(length:--type-body)">
            {line}
          </p>
          <ContinueButton target={landing.target} />
        </div>
      </div>

      {/* After the controls in the DOM, so Tab reaches Continue before the fifteen stars. */}
      <div className="absolute inset-0 z-0">
        <Constellation regions={landing.regions} />
      </div>
    </div>
  );
}

function ContinueButton({ target }: { target: ContinueTarget | null }) {
  const t = useT();
  if (!target) {
    return (
      <WorldLink href={STAR_CHART_HREF} tone="paper" size="large" className="w-full">
        {t("Open the star chart")}
      </WorldLink>
    );
  }
  const where =
    target.step.kind === "level"
      ? t("{title}, level {index}", { title: target.regionTitle, index: target.step.index })
      : target.step.kind === "assessment"
        ? t("{title}, shadow duel {index}", { title: target.regionTitle, index: target.step.index })
        : target.step.kind === "boss"
          ? t("{title}, boss", { title: target.regionTitle })
          : target.regionTitle;
  return (
    <WorldLink href={target.href} tone="paper" size="large" className="min-h-15 w-full flex-col items-start justify-center gap-0 py-2.5 text-left">
      <span className="text-(length:--type-body) font-[650]">{target.verb === "start" ? t("Start") : t("Continue")}</span>
      <span className="text-(length:--type-label) font-normal text-night-deep/70">{where}</span>
    </WorldLink>
  );
}
