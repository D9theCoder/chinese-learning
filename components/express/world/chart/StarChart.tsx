"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BrushRing } from "@/components/express/world/art/frames/brush-ring/BrushRing";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { PlanetGlobe } from "@/components/express/world/art/PlanetGlobe";
import { Button } from "@/components/ui/button";
import { WorldBackButton, WorldButton } from "@/components/express/world/ui/controls";
import { useResource } from "@/components/express/use-resource";
import { expressUrl } from "@/lib/express/routes";
import type { PlanetsMapResponse } from "@/lib/express/types";
import { assignSlots, landscapeChart, pct, portraitChart, type ChartLayout } from "@/lib/express/world/chart";
import { isPlanetOpen } from "@/lib/express/world/progress";
import type { Planet } from "@/lib/express/world/types";
import { motionAllowed } from "@/lib/express/world/motion";
import { useArrival } from "@/components/express/world/world-helpers";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";

/** How long the zoom into a planet runs before the landing opens; reduced motion and Celebrations off skip it. */
const TRAVEL_MS = 520;

const ground = "relative flex-1 overflow-hidden text-on-night";

/**
 * The star chart (`/express/chart`): the travel screen between planets. Fine
 * gold orbits, the current planet in its brush ring with "You are here",
 * and the planets still to come as dark discs that explain themselves and
 * never navigate (docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md §4).
 * Choosing the current planet zooms into it, then opens its landing.
 */
export function StarChart({ currentPlanetId }: { currentPlanetId: string }) {
  const t = useT();
  const router = useRouter();
  const resource = useResource<PlanetsMapResponse>(expressUrl({ kind: "planets" }));
  const planets = resource.value?.data.planets;
  const [notice, setNotice] = useState<Planet | null>(null);
  const [traveling, setTraveling] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const current = planets?.find((planet) => planet.id === currentPlanetId && isPlanetOpen(planet)) ?? planets?.find(isPlanetOpen) ?? null;
  const arrive = useArrival(Boolean(planets && current));

  if (resource.error) {
    return (
      <div className={ground}>
        <div className="relative grid max-w-sm gap-4 p-4">
          <WorldBackButton href="/express" label={t("Back to Express Learn")} />
          <h1 className="m-0 text-(length:--type-headline)">{t("The star chart did not load")}</h1>
          <p className="m-0 text-on-night-muted">{t(resource.error)}</p>
          <WorldButton tone="paper" onClick={resource.retry} className="w-fit">{t("Retry")}</WorldButton>
        </div>
      </div>
    );
  }

  if (!planets || !current) {
    return (
      <div className={ground} role="status" aria-label={t("Loading star chart")}>
      </div>
    );
  }

  function travel(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    if (!motionAllowed()) return;
    event.preventDefault();
    setTraveling(true);
    timer.current = setTimeout(() => router.push("/express", { transitionTypes: ["world-in"] }), TRAVEL_MS);
  }

  const explain = notice
    ? t("{title} opens later.", { title: notice.title })
    : "";

  return (
    <div className={cn(ground, arrive)} data-traveling={traveling ? "" : undefined}>
      <Stage layout={portraitChart} className="lg:hidden" planets={planets} currentId={current.id} traveling={traveling} onTravel={travel} onLocked={setNotice} />
      <Stage layout={landscapeChart} className="hidden lg:block" planets={planets} currentId={current.id} traveling={traveling} onTravel={travel} onLocked={setNotice} />

      <header className={cn("absolute inset-x-0 top-0 z-10 flex items-center gap-3 p-4 transition-opacity duration-300 lg:px-8 lg:pt-6", traveling && "opacity-0")}>
        <WorldBackButton href="/express" label={t("Back to {title}", { title: current.title })} />
        <h1 className="m-0 text-(length:--type-title) font-[650] tracking-tight">{t("Star chart")}</h1>
      </header>

      <div
        role="status"
        className={cn("pointer-events-none absolute inset-x-0 top-16 z-10 flex items-center gap-1 px-4 transition-opacity duration-300 lg:top-20 lg:px-8", traveling && "opacity-0")}
      >
        {notice ? (
          <>
            <CastFigure castId="ge-chan" className="h-24 w-auto shrink-0" />
            <p className="relative max-w-sm rounded-2xl bg-on-night px-3.5 py-3 text-(length:--type-label) leading-snug text-night before:absolute before:top-1/2 before:-left-1.5 before:-mt-1.5 before:size-3 before:rotate-45 before:bg-on-night">
              {explain}
            </p>
          </>
        ) : null}
      </div>
    </div>
  );
}

type StageProps = {
  layout: ChartLayout;
  className?: string;
  planets: readonly Planet[];
  currentId: string;
  traveling: boolean;
  onTravel: (event: React.MouseEvent<HTMLAnchorElement>) => void;
  onLocked: (planet: Planet) => void;
};

/** One composition: a box with the stage's aspect that fits the area, orbits behind and planets in percents. */
function Stage({ layout, className, planets, currentId, traveling, onTravel, onLocked }: StageProps) {
  const t = useT();
  const placed = assignSlots(planets, currentId, layout.slots.length);
  const holes = `orbit-holes-${useId().replace(/[^\w-]/g, "")}`;
  // Fit the area, but never smaller than the labels can bear: a small screen scrolls instead.
  const box: CSSProperties = {
    aspectRatio: `${layout.width} / ${layout.height}`,
    width: `min(100cqw, max(${layout.width > 600 ? 720 : 340}px, 100cqh * ${layout.width / layout.height}))`,
  };
  return (
    <div className={cn("absolute inset-0 overflow-y-auto overscroll-contain [container-type:size]", className)}>
      <div className="flex min-h-full items-center justify-center">
      <div className="relative shrink-0" style={box}>
        <svg aria-hidden="true" focusable="false" viewBox={`0 0 ${layout.width} ${layout.height}`} className={cn("pointer-events-none absolute inset-0 size-full overflow-visible transition-opacity duration-300", traveling && "opacity-0")}>
          {/* The globes are painted under the page, so the orbits part around them. */}
          <defs>
            <mask id={holes} maskUnits="userSpaceOnUse" x={-layout.width} y={-layout.height} width={layout.width * 3} height={layout.height * 3}>
              <rect x={-layout.width} y={-layout.height} width={layout.width * 3} height={layout.height * 3} fill="white" />
              {placed.map(({ planet, slot }) => (
                <circle
                  key={planet.id}
                  cx={layout.slots[slot].x}
                  cy={layout.slots[slot].y}
                  r={planet.id === currentId ? layout.frame * 0.23 + 4 : layout.slots[slot].size / 2 + 3}
                  fill="black"
                />
              ))}
            </mask>
          </defs>
          <g fill="none" className="stroke-gold" strokeWidth="1" mask={`url(#${holes})`}>
            {layout.orbits.radii.map((radius, index) => (
              <circle key={radius} cx={layout.orbits.cx} cy={layout.orbits.cy} r={radius} strokeOpacity={layout.orbits.opacities[index]} vectorEffect="non-scaling-stroke" />
            ))}
          </g>
        </svg>
        <ul aria-label={t("Planets")} className="m-0 list-none p-0">
          {placed.map(({ planet, slot }) => {
            const spot = layout.slots[slot];
            const isCurrent = planet.id === currentId;
            const open = isPlanetOpen(planet);
            // A preview world is walked through like any other; its lessons come later.
            const preview = planet.status === "preview";
            const labelOffset = isCurrent ? layout.frame / 2 + 3 : spot.size / 2 + 6;
            const place: CSSProperties = { left: pct(spot.x, layout.width), top: pct(spot.y, layout.height) };
            return (
              <li key={planet.id} className="pointer-events-none absolute inset-0">
                {preview && !isCurrent ? (
                  <Link
                    href={`/express/${planet.id}`}
                    transitionTypes={["world-in"]}
                    aria-label={t("{title}, lessons coming later", { title: planet.title })}
                    className={cn(
                      "pointer-events-auto absolute block -translate-1/2 rounded-full transition-opacity duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow",
                      traveling && "opacity-0",
                    )}
                    style={{ ...place, width: `max(44px, ${pct(spot.size, layout.width)})`, aspectRatio: "1" }}
                  >
                    <PlanetGlobe planetId={planet.id} hidden={traveling} className="absolute inset-0 size-full" />
                  </Link>
                ) : open ? (
                  <Link
                    href="/express"
                    transitionTypes={["world-in"]}
                    onClick={isCurrent ? onTravel : undefined}
                    aria-label={isCurrent ? t("{title}, you are here", { title: planet.title }) : planet.title}
                    aria-current={isCurrent ? "location" : undefined}
                    className={cn(
                      "pointer-events-auto absolute block -translate-1/2 rounded-full transition-transform duration-500 ease-in focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow",
                      traveling && isCurrent && "scale-[6]",
                      traveling && !isCurrent && "opacity-0",
                    )}
                    style={{ ...place, width: pct(layout.frame, layout.width), aspectRatio: "1" }}
                  >
                    <PlanetGlobe planetId={planet.id} hidden={traveling && !isCurrent} className="absolute top-1/2 left-1/2 aspect-square w-[46%] -translate-1/2" />
                    <BrushRing level={planet.hskLevel} className="absolute inset-0 size-full overflow-visible" />
                  </Link>
                ) : (
                  <Button
                    variant="ghost"
                    aria-label={t("{title}, coming later", { title: planet.title })}
                    onClick={() => onLocked(planet)}
                    className={cn(
                      "pointer-events-auto absolute -translate-1/2 rounded-full! border-0! bg-transparent! p-0! hover:bg-transparent! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow transition-opacity duration-300",
                      traveling && "opacity-0",
                    )}
                    style={{ ...place, width: `max(44px, ${pct(spot.size, layout.width)})`, aspectRatio: "1" }}
                  >
                    <PlanetGlobe planetId={planet.id} locked hidden={traveling} className="absolute inset-0 size-full" />
                  </Button>
                )}
                <div
                  className={cn(
                    "pointer-events-none absolute -translate-x-1/2 text-center transition-opacity duration-300",
                    isCurrent ? "w-44" : "",
                    traveling && "opacity-0",
                  )}
                  style={{
                    // A label stays 12 units inside the screen edge (Moon Archive sat flush at x=0).
                    left: isCurrent ? place.left : pct(Math.min(Math.max(spot.x, Math.min(128, layout.width - 24) / 2 + 12), layout.width - Math.min(128, layout.width - 24) / 2 - 12), layout.width),
                    top: pct(spot.y + labelOffset, layout.height),
                    ...(isCurrent ? {} : { width: pct(Math.min(128, layout.width - 24), layout.width) }),
                  }}
                  aria-hidden="true"
                >
                  <p className={cn("m-0 border-b pb-1 font-[650]", isCurrent ? "border-gold text-(length:--type-body)" : "border-gold-deep text-(length:--type-label) text-on-night-muted")}>
                    {planet.title}
                  </p>
                  <p className="m-0 mt-1 text-(length:--type-micro) text-on-night-muted">
                    {isCurrent ? t("You are here") : open ? "" : preview ? t("Lessons coming later") : t("Coming later")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      </div>
    </div>
  );
}

