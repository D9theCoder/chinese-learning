"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, type CSSProperties } from "react";
import { LanternStar } from "@/components/express/world/art/lantern-star/LanternStar";
import { desktopConstellation, phoneConstellation, routePath, type LandingRegion } from "@/lib/express/world/landing";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";

type StarVars = CSSProperties & Record<"--px" | "--py" | "--dx" | "--dy", string>;

/**
 * The planet's regions as lantern stars of a constellation, joined by a fine
 * dotted route; a lit star draws a gold line to the next. On a phone the route
 * climbs a tall column that scrolls inside the screen (the region to continue
 * is centred on arrival); from 1024px it climbs diagonally across the area.
 * Every star is a 44px link named by its region and state.
 */
export function Constellation({ regions }: { regions: readonly LandingRegion[] }) {
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  const phone = useMemo(() => phoneConstellation(regions.length), [regions.length]);
  const desktop = useMemo(() => desktopConstellation(regions.length), [regions.length]);
  const currentIndex = regions.findIndex((region) => region.state === "current");

  useEffect(() => {
    const box = scroller.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    const point = phone.points[currentIndex >= 0 ? currentIndex : regions.length - 1];
    if (!point) return;
    // Centre the star in the space between the corner controls and Ge-chan's group.
    const bottom = box.parentElement?.querySelector<HTMLElement>("[data-landing-bottom]")?.offsetHeight ?? 260;
    // The scroller starts below the corner chip, so the star centres in what is left.
    box.scrollTop = Math.max(0, point.y - (box.clientHeight - bottom) * 0.45);
  }, [phone.points, currentIndex, regions.length]);

  // Only the region to continue and the lantern lit last carry a visible name; the rest show theirs on hover or focus.
  const lastLit = regions.reduce((last, region, index) => (region.state === "lit" ? index : last), -1);
  const litSegments = regions.flatMap((region, index) => (region.state === "lit" && index < regions.length - 1 ? [index] : []));

  const label = (region: LandingRegion) =>
    region.state === "lit"
      ? t("{title}, lantern lit", { title: region.title })
      : region.state === "current"
        ? t("{title}, current region, {done} of {total} levels done", {
            title: region.title,
            done: region.progress?.levelsDone ?? 0,
            total: region.progress?.levelsTotal ?? 0,
          })
        : t("{title}, not started", { title: region.title });

  return (
    <div ref={scroller} className="absolute inset-x-0 top-24 bottom-0 scroll-pb-80 overflow-y-auto overscroll-contain [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_28px)] lg:inset-0 lg:overflow-hidden lg:[mask-image:none]">
      <div className="relative h-(--ph) w-full lg:h-full" style={{ "--ph": `${phone.height}px` } as CSSProperties}>
        <svg aria-hidden="true" focusable="false" viewBox={`0 0 100 ${phone.height}`} preserveAspectRatio="none" className="absolute inset-0 size-full lg:hidden">
          <Route points={phone.points} litSegments={litSegments} />
        </svg>
        <svg aria-hidden="true" focusable="false" viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 hidden size-full lg:block">
          <Route points={desktop} litSegments={litSegments} />
        </svg>
        <ul className="m-0 list-none p-0">
          {regions.map((region, index) => {
            const vars: StarVars = {
              "--px": `${phone.points[index].x}%`,
              "--py": `${phone.points[index].y}px`,
              "--dx": `${desktop[index].x}%`,
              "--dy": `${desktop[index].y}%`,
            };
            const named = region.state === "current" || index === lastLit;
            return (
              <li key={region.id} className="group absolute top-(--py) left-(--px) size-0 lg:top-(--dy) lg:left-(--dx)" style={vars}>
                <Link
                  href={region.href}
                  aria-label={label(region)}
                  aria-current={region.state === "current" ? "step" : undefined}
                  className="absolute top-0 left-0 grid size-11 -translate-1/2 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-glow"
                >
                  <LanternStar state={region.state} className="size-11" style={{ "--i": index } as CSSProperties} />
                </Link>
                <div
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute [text-shadow:0_1px_10px_rgb(10_15_28/0.95),0_0_4px_rgb(10_15_28/0.9)]",
                    region.state === "lit"
                      ? "top-6 left-0 w-44 -translate-x-1/2 text-center"
                      : cn(
                          "top-0 w-40 -translate-y-1/2 lg:right-7 lg:left-auto lg:w-44 lg:text-right",
                          phone.points[index].x > 50 ? "right-7 left-auto text-right" : "right-auto left-7 text-left",
                        ),
                    !named && "opacity-0 group-focus-within:opacity-100 group-hover:opacity-100",
                  )}
                >
                  <p
                    className={cn(
                      "m-0 text-on-night-muted",
                      region.state === "current" ? "text-(length:--type-body) font-[650] text-on-night" : "text-(length:--type-micro)",
                    )}
                  >
                    {region.title}
                  </p>
                  {region.state === "current" && region.progress ? (
                    <p className="m-0 mt-0.5 text-(length:--type-micro) text-on-night-muted">
                      {t("{done} of {total} levels done", { done: region.progress.levelsDone, total: region.progress.levelsTotal })}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

/** The dotted route and, over it, a solid gold line from each lit star to the next. */
function Route({ points, litSegments }: { points: readonly { x: number; y: number }[]; litSegments: readonly number[] }) {
  return (
    <g fill="none" strokeLinecap="round" vectorEffect="non-scaling-stroke">
      <path d={routePath(points)} className="stroke-on-night-muted/35" strokeWidth="1" strokeDasharray="2 5" vectorEffect="non-scaling-stroke" />
      {litSegments.map((index) => (
        <path key={index} d={routePath(points, index, index + 1)} className="stroke-gold" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  );
}
