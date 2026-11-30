"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { hasDiorama } from "@/components/express/world/stage/biomes";
import { clearDiorama, setDiorama, useDioramaFailed, useStageStatus, type DioramaStop } from "@/components/express/world/stage/planet-anchors";
import { routePath, type LandingRegion } from "@/lib/express/world/landing";
import { outlinePath, provinceMap, type ProvinceLayout } from "@/lib/express/world/province-map";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useMediaQuery } from "@/lib/ui/use-media-query";
import { cn } from "cn";

type Vars = CSSProperties & Record<`--${string}`, string>;

// Matches Tailwind's `--breakpoint-lg: 1040px`, like the region trail.
const DESKTOP_QUERY = "(min-width: 1040px)";
// Tailwind's `sm` (640px). Narrower is a phone held upright: three plaques
// across would touch, so only the province to continue and the one lit last
// keep their names (owner, 2026-11-27: hide names only on a small screen).
const NAMED_QUERY = "(min-width: 640px)";

/** True when the map draws itself flat: no WebGL, no painted art for the planet, or its art failed. */
export function useFlatMap(planetId: string) {
  const status = useStageStatus();
  const artFailed = useDioramaFailed(planetId);
  return status === "failed" || !hasDiorama(planetId) || artFailed;
}

/**
 * The planet as a map of one country (owner, 2026-11-27): each region is a
 * province, its capital the link, and a road joins the capitals in order.
 * On a planet with painted art the world stage paints the country under these
 * links: raised provinces in a dusk sea, the road, a capital pad and lantern
 * in each, Ge-chan standing in the province to continue, and mist over the
 * ones not reached yet. Without WebGL the map draws itself flat, and the flat
 * drawing also shows until the painted map is ready. Every province is one link
 * named by its region and state; clicking anywhere in a province follows it.
 */
export function ProvinceMap({
  planetId,
  regions,
  preview = false,
}: {
  planetId: string;
  regions: readonly LandingRegion[];
  /** A world with no lessons yet: every province in colour, no lantern lit. */
  preview?: boolean;
}) {
  const t = useT();
  const flat = useFlatMap(planetId);
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    const read = () => {
      const width = Math.round(box.clientWidth);
      const height = Math.round(box.clientHeight);
      setSize((old) => (old && old.width === width && old.height === height ? old : { width, height }));
    };
    read();
    const observer = new ResizeObserver(read);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const count = regions.length;
  const width = size?.width ?? 0;
  const height = size?.height ?? 0;
  // A phone's map depends on the width alone, so a height change (rotation, a split screen) keeps its scroll.
  const phone = useMemo(
    () => (width >= 1 && count > 0 ? provinceMap({ count, width, desktop: false, seed: planetId }) : null),
    [width, count, planetId],
  );
  const desktop = useMemo(
    () => (width >= 1 && count > 0 ? provinceMap({ count, width, height, desktop: true, seed: planetId }) : null),
    [width, height, count, planetId],
  );
  const layouts = useMemo(() => (phone && desktop ? { phone, desktop } : null), [phone, desktop]);
  const wide = useMediaQuery(DESKTOP_QUERY);
  const roomy = useMediaQuery(NAMED_QUERY);
  const active = wide ? desktop : phone;

  const currentIndex = regions.findIndex((region) => region.state === "current");
  const allLit = count > 0 && regions.every((region) => region.state === "lit");
  const anchor = currentIndex >= 0 ? currentIndex : count - 1;
  // Only the region to continue and the one lit last carry a visible name on a phone; the rest show theirs on hover or focus.
  const lastLit = regions.reduce((last, region, index) => (region.state === "lit" ? index : last), -1);

  // Centre the province to continue when the map scrolls, between the corner controls and Continue.
  // Once per layout and per province to continue: a phone's layout changes only with its width.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !active || box.scrollHeight <= box.clientHeight + 1) return;
    const point = active.capitals[anchor];
    if (!point) return;
    const bottom = box.parentElement?.querySelector<HTMLElement>("[data-landing-bottom]")?.offsetHeight ?? 200;
    box.scrollTop = Math.max(0, point.y - (box.clientHeight - bottom) * 0.5);
  }, [active, anchor]);

  // The world stage lays the country under these links.
  useEffect(() => {
    const element = stage.current;
    const box = scroller.current;
    if (!element || !box || !layouts || !hasDiorama(planetId)) return;
    const shapes = (layout: ProvinceLayout) => ({ provinces: layout.provinces, coast: layout.coast });
    setDiorama({
      planetId,
      regionKey: `${planetId}:map`,
      element,
      scroller: box,
      phone: { height: layouts.phone.height, points: layouts.phone.capitals },
      desktop: { height: layouts.desktop.height, points: layouts.desktop.capitals },
      stops: regions.map(
        (region, index): DioramaStop => ({
          kind: "level",
          state: region.state === "current" ? "next" : region.state === "lit" && !preview ? "done" : "todo",
          label: {
            phone: roomy || region.state === "current" || index === lastLit ? "below" : "none",
            desktop: "below",
          },
        }),
      ),
      anchor,
      cleared: allLit,
      map: {
        phone: shapes(layouts.phone),
        desktop: shapes(layouts.desktop),
        states: regions.map((region) => region.state),
      },
    });
    return () => clearDiorama(element);
  }, [planetId, regions, layouts, anchor, allLit, lastLit, roomy, preview]);

  const label = (region: LandingRegion) =>
    preview
      ? t("{title}, lessons coming later", { title: region.title })
      : region.state === "lit"
      ? t("{title}, lantern lit", { title: region.title })
      : region.state === "current"
        ? t("{title}, current region, {done} of {total} levels done", {
            title: region.title,
            done: region.progress?.levelsDone ?? 0,
            total: region.progress?.levelsTotal ?? 0,
          })
        : t("{title}, not started", { title: region.title });

  const stageVars: Vars = layouts
    ? { "--hm": `${layouts.phone.height}px`, "--hd": `${layouts.desktop.height}px` }
    : { "--hm": "0px", "--hd": "0px" };

  return (
    <div
      ref={scroller}
      data-province-map={flat ? "flat" : "diorama"}
      className="absolute inset-x-0 top-24 bottom-0 overflow-y-auto overscroll-contain [scrollbar-width:none] lg:inset-0"
    >
      <div ref={stage} className="group/map relative h-(--hm) w-full lg:h-(--hd)" style={stageVars}>
        {layouts ? (
          <>
            <FlatMap layout={layouts.phone} regions={regions} className="lg:hidden" hideWhenPainted={!flat} />
            <FlatMap layout={layouts.desktop} regions={regions} className="hidden lg:block" hideWhenPainted={!flat} />
            {/* Ge-chan at her capital wherever the map is drawn flat: always without WebGL, and until the painted Ge-chan stands there. */}
            <GeChanAt
              phone={layouts.phone.capitals[anchor]}
              desktop={layouts.desktop.capitals[anchor]}
              cheer={allLit}
              hideWhenPainted={!flat}
            />
            <PointerLayer layout={layouts.phone} links={links} className="lg:hidden" />
            <PointerLayer layout={layouts.desktop} links={links} className="hidden lg:block" />
            <ol aria-label={t("Provinces, from the first region up")} className="m-0 list-none p-0">
              {regions.map((region, index) => {
                const phoneX = layouts.phone.capitals[index].x;
                const vars: Vars = {
                  "--xm": `${phoneX}%`,
                  "--ym": `${layouts.phone.capitals[index].y}px`,
                  "--xd": `${layouts.desktop.capitals[index].x}%`,
                  "--yd": `${layouts.desktop.capitals[index].y}px`,
                };
                const current = region.state === "current";
                const named = current || index === lastLit;
                return (
                  <li
                    key={region.id}
                    data-province={region.state}
                    className="group absolute top-(--ym) left-(--xm) h-12 w-17 -translate-1/2 lg:top-(--yd) lg:left-(--xd)"
                    style={vars}
                  >
                    <Link
                      ref={(node) => {
                        links.current[index] = node;
                      }}
                      href={region.href}
                      aria-label={label(region)}
                      aria-current={current ? "step" : undefined}
                      transitionTypes={["world-in"]}
                      data-icon-host=""
                      className="absolute inset-0 grid place-items-center rounded-[50%] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow"
                    >
                      {/* Ge-chan stands in the province to continue: it carries no badge over the painted map. */}
                      {current && !flat ? null : (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid h-7 min-w-10 place-items-center rounded-[50%] px-2 text-(length:--type-label) font-bold shadow-md transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0",
                            region.state === "lit"
                              ? "bg-on-night text-night-deep"
                              : current
                                ? "bg-gold text-night-deep ring-2 ring-glow"
                                : "bg-night text-on-night ring-1 ring-gold-deep",
                          )}
                        >
                          {region.order}
                        </span>
                      )}
                    </Link>
                    <span
                      aria-hidden="true"
                      className={cn(
                        // A plaque widens for a long word (Chrysanthemum) instead of splitting it.
                        "pointer-events-none absolute top-full z-0 mt-1 w-32 min-w-min rounded-lg bg-night px-2.5 py-1.5 text-center leading-snug wrap-normal shadow-lg",
                        // On a phone, plaques by the coast lean inward so they stay on the screen.
                        phoneX < 30 ? "left-0" : phoneX > 70 ? "right-0" : "left-1/2 -translate-x-1/2",
                        "sm:right-auto sm:left-1/2 sm:-translate-x-1/2",
                        !named && "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 sm:opacity-100",
                      )}
                    >
                      <span className={cn("block text-(length:--type-label)", current ? "font-[650]" : region.state === "dim" && "text-on-night-muted")}>
                        {region.title}
                      </span>
                      {current && region.progress ? (
                        <span className="block text-(length:--type-micro) text-on-night-muted">
                          {t("{done} of {total} levels done", { done: region.progress.levelsDone, total: region.progress.levelsTotal })}
                        </span>
                      ) : null}
                    </span>
                  </li>
                );
              })}
            </ol>
          </>
        ) : null}
      </div>
    </div>
  );
}

/**
 * The flat map's Ge-chan, standing just beside her capital's badge (to its
 * left near the east coast). On the flat map she is kept shorter than a map row
 * (80px, 96px on desktop) so her head stays clear of the name plaque in the
 * province above; before the painted map is up she keeps the puppet's size.
 */
function GeChanAt({
  phone,
  desktop,
  cheer,
  hideWhenPainted,
}: {
  phone: { x: number; y: number } | undefined;
  desktop: { x: number; y: number } | undefined;
  cheer: boolean;
  hideWhenPainted: boolean;
}) {
  if (!phone || !desktop) return null;
  const leftM = phone.x > 70;
  const leftD = desktop.x > 85;
  const vars: Vars = {
    "--gxm": `calc(${phone.x}% ${leftM ? "-" : "+"} 30px)`,
    "--gym": `${phone.y + (hideWhenPainted ? 26 : 34)}px`,
    "--gxd": `calc(${desktop.x}% ${leftD ? "-" : "+"} 36px)`,
    "--gyd": `${desktop.y + 30}px`,
  };
  return (
    <div
      aria-hidden="true"
      data-ge-chan-group=""
      className={cn(
        "pointer-events-none absolute top-(--gym) left-(--gxm) z-10 -translate-y-full transition-opacity duration-500 lg:top-(--gyd) lg:left-(--gxd)",
        leftM && "max-lg:-translate-x-full",
        leftD && "lg:-translate-x-full",
        hideWhenPainted && "group-data-[diorama=ready]/map:opacity-0",
      )}
      style={vars}
    >
      <CastFigure castId="ge-chan" mood={cheer ? "cheer" : "neutral"} className={hideWhenPainted ? "h-24 w-auto lg:h-32" : "h-20 w-auto lg:h-24"} />
    </div>
  );
}

const provinceFill: Record<LandingRegion["state"], string> = {
  lit: "fill-night-accent",
  current: "fill-gold-deep/45",
  dim: "fill-star-dim/35",
};

/**
 * The country drawn flat: provinces in their state's colour, the coast, and
 * the road (gold from each lit capital to the next). Shown without WebGL, and
 * until the painted map is up.
 */
function FlatMap({
  layout,
  regions,
  className,
  hideWhenPainted,
}: {
  layout: ProvinceLayout;
  regions: readonly LandingRegion[];
  className: string;
  hideWhenPainted: boolean;
}) {
  const litSegments = regions.flatMap((region, index) => (region.state === "lit" && index < regions.length - 1 ? [index] : []));
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-map-flat=""
      viewBox={`0 0 100 ${layout.height}`}
      preserveAspectRatio="none"
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 w-full transition-opacity duration-500",
        hideWhenPainted && "group-data-[diorama=ready]/map:opacity-0",
        className,
      )}
      style={{ height: layout.height }}
    >
      <path d={outlinePath(layout.coast)} className="fill-night-deep/60 stroke-on-night-muted/50" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {layout.provinces.map((outline, index) => (
        <path
          key={index}
          d={outlinePath(outline)}
          className={cn(provinceFill[regions[index]?.state ?? "dim"], "stroke-night-hairline")}
          strokeWidth="1.5"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      <g fill="none" strokeLinecap="round">
        <path d={routePath(layout.capitals)} className="stroke-on-night-muted/45" strokeWidth="2" strokeDasharray="3 7" vectorEffect="non-scaling-stroke" />
        {litSegments.map((index) => (
          <path key={index} d={routePath(layout.capitals, index, index + 1)} className="stroke-gold" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}

/**
 * Each province as a click target that follows its capital's link, so the
 * whole province answers a tap while the links stay the one way in for
 * keyboards and screen readers.
 */
function PointerLayer({
  layout,
  links,
  className,
}: {
  layout: ProvinceLayout;
  links: RefObject<(HTMLAnchorElement | null)[]>;
  className: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 100 ${layout.height}`}
      preserveAspectRatio="none"
      className={cn("absolute inset-x-0 top-0 w-full", className)}
      style={{ height: layout.height }}
    >
      {layout.provinces.map((outline, index) => (
        <path
          key={index}
          d={outlinePath(outline)}
          className="cursor-pointer fill-on-night/0 transition-[fill] duration-150 hover:fill-on-night/10"
          onClick={() => links.current[index]?.click()}
        />
      ))}
    </svg>
  );
}
