"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import { BossStill } from "@/components/express/world/cast/BossStill";
import { CastFigure } from "@/components/express/world/cast/CastFigure";
import { hasDiorama } from "@/components/express/world/stage/biomes";
import { chapterOf } from "@/lib/express/world/art";
import {
  clearDiorama,
  setDiorama,
  useDioramaFailed,
  useStageStatus,
  type DioramaStop,
} from "@/components/express/world/stage/planet-anchors";
import { WorldLink } from "@/components/express/world/ui/controls";
import { Stars } from "@/components/express/world/ui/Stars";
import { trailPath, type LabelSide, type Trail as TrailModel, type TrailLayout, type TrailStop } from "@/lib/express/world/trail";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";

type Vars = CSSProperties & Record<`--${string}`, string>;

// Matches Tailwind's `--breakpoint-lg: 1040px` in app/styles/tokens.css so the
// painted scene, scroll target, and HTML stops swap layouts at the exact same width.
const DESKTOP_QUERY = "(min-width: 1040px)";

/**
 * A region's trail, climbing a scrolling stage to the boss. Positions are
 * percents across and pixels down, so the same model draws the phone's zigzag
 * and the wide screen's diagonal (`lib/express/world/trail.ts`). Stops are
 * links in order from the first level up.
 *
 * On a planet with painted art (owner, 2026-11-29) the world stage lays the
 * chapter's painted ground under this trail: a stone pad under every link, the
 * path between them, Ge-chan standing on the next stop and the boss on its
 * platform. The links here are the pads' hit areas, each with a small badge,
 * and every label sits on an opaque plaque. Without WebGL, on a planet without
 * painted art, or when the art cannot load, the trail draws itself flat: raised
 * tiles, the route, the boss's still and Ge-chan beside the next stop.
 */
export function Trail({ trail, planetId, regionKey }: { trail: TrailModel; planetId: string; regionKey: string }) {
  const t = useT();
  const status = useStageStatus();
  const modelsFailed = useDioramaFailed(planetId);
  const flat = status === "failed" || !hasDiorama(planetId) || modelsFailed;
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const nextIndex = Math.max(0, trail.stops.findIndex((stop) => stop.next));
  const anchorIndex = trail.nextKey ? nextIndex : trail.stops.length - 1;

  useEffect(() => {
    const box = scroller.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    const layout = window.matchMedia(DESKTOP_QUERY).matches ? trail.desktop : trail.phone;
    const point = layout.points[anchorIndex];
    if (point) box.scrollTop = Math.max(0, point.y - box.clientHeight * 0.55);
  }, [trail.phone, trail.desktop, anchorIndex]);

  // The world stage lays the chapter's ground under this trail (its pads under these links).
  useEffect(() => {
    const element = stage.current;
    const box = scroller.current;
    if (!element || !box || !hasDiorama(planetId)) return;
    setDiorama({
      planetId,
      regionKey,
      element,
      scroller: box,
      phone: trail.phone,
      desktop: trail.desktop,
      stops: trail.stops.map((stop): DioramaStop => ({ kind: stop.kind, state: dioramaState(stop), label: stop.label })),
      anchor: anchorIndex,
      cleared: trail.cleared,
    });
    return () => clearDiorama(element);
  }, [planetId, regionKey, trail, anchorIndex]);

  const anchor = trail.stops[anchorIndex];
  const geSide = anchor?.kind === "boss" ? "left" : "right";
  const stageVars: Vars = { "--hm": `${trail.phone.height}px`, "--hd": `${trail.desktop.height}px` };

  return (
    <div
      ref={scroller}
      data-trail={flat ? "flat" : "diorama"}
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none]",
        flat && "[mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)] lg:[mask-image:none]",
      )}
    >
      <div ref={stage} className="relative h-(--hm) w-full lg:h-(--hd)" style={stageVars}>
        {flat ? (
          <>
            <Route layout={trail.phone} trail={trail} className="lg:hidden" />
            <Route layout={trail.desktop} trail={trail} className="hidden lg:block" />
          </>
        ) : null}

        <ol aria-label={t("Path to the boss, from the first level up")} className="m-0 list-none p-0">
          {trail.stops.map((stop, index) => (
            <Stop key={stop.key} stop={stop} flat={flat} planetId={planetId} chapter={chapterOf(regionKey) ?? "r01"} phone={trail.phone.points[index]} desktop={trail.desktop.points[index]} />
          ))}
        </ol>

        {flat && anchor ? (
          <div
            data-ge-chan-group=""
            className={cn(
              "pointer-events-none absolute left-(--gxm) top-(--gym) z-10 -translate-y-full",
              geSide === "left" && "-translate-x-full",
              "lg:left-(--gxd) lg:top-(--gyd)",
            )}
            style={
              {
                "--gxm": `calc(${trail.phone.points[anchorIndex].x}% ${geSide === "left" ? "-" : "+"} ${anchor.kind === "boss" ? 58 : 48}px)`,
                "--gym": `${trail.phone.points[anchorIndex].y + 30}px`,
                "--gxd": `calc(${trail.desktop.points[anchorIndex].x}% ${geSide === "left" ? "-" : "+"} ${anchor.kind === "boss" ? 70 : 56}px)`,
                "--gyd": `${trail.desktop.points[anchorIndex].y + 36}px`,
              } as Vars
            }
          >
            <CastFigure castId="ge-chan" mood={trail.cleared ? "cheer" : "neutral"} className="h-24 w-auto lg:h-32" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function dioramaState(stop: TrailStop): DioramaStop["state"] {
  if (stop.next) return "next";
  if (stop.state === "defeated") return "defeated";
  return stop.state === "done" || stop.state === "scored" ? "done" : "todo";
}

/** The flat route behind the tiles: solid gold up to the next stop, dashed beyond. */
function Route({ layout, trail, className }: { layout: TrailLayout; trail: TrailModel; className: string }) {
  const nextIndex = trail.stops.findIndex((stop) => stop.next);
  const reached = trail.nextKey === null ? layout.points.length : nextIndex + 1;
  const walked = trailPath(layout.points.slice(0, reached));
  const ahead = trail.nextKey === null ? "" : trailPath(layout.points.slice(nextIndex));
  return (
    <svg aria-hidden="true" focusable="false" viewBox={`0 0 100 ${layout.height}`} preserveAspectRatio="none" className={cn("pointer-events-none absolute inset-x-0 top-0 w-full", className)} style={{ height: layout.height }}>
      {ahead ? <path d={ahead} fill="none" className="stroke-on-night-muted" strokeOpacity="0.45" strokeWidth="2" strokeDasharray="3 7" strokeLinecap="round" vectorEffect="non-scaling-stroke" /> : null}
      {walked ? <path d={walked} fill="none" className="stroke-gold" strokeWidth="3" strokeLinecap="round" vectorEffect="non-scaling-stroke" /> : null}
    </svg>
  );
}

const tileSize = (stop: TrailStop) => (stop.kind === "boss" ? "size-24" : stop.next ? "size-17" : "size-15");
/** Over a painted pad the link is the pad's top, seen at an angle; over the boss, the boss himself. */
const padSize = (stop: TrailStop) => (stop.kind === "boss" ? "h-32 w-24" : "h-12 w-17");

function Stop({
  stop,
  flat,
  planetId,
  chapter,
  phone,
  desktop,
}: {
  stop: TrailStop;
  flat: boolean;
  planetId: string;
  chapter: string;
  phone: { x: number; y: number };
  desktop: { x: number; y: number };
}) {
  const vars: Vars = { "--xm": `${phone.x}%`, "--ym": `${phone.y}px`, "--xd": `${desktop.x}%`, "--yd": `${desktop.y}px` };
  const tone = stop.kind === "boss" ? "boss" : stop.next ? "gold" : stop.state === "done" ? "paper" : "night";
  const shared = {
    href: stop.href,
    "aria-label": stop.name,
    "data-stop": stop.kind,
    "data-state": stop.state,
    ...(stop.next ? { "aria-current": "step" as const } : {}),
  };
  return (
    <li className={cn("absolute left-(--xm) top-(--ym) -translate-x-1/2 -translate-y-1/2 lg:left-(--xd) lg:top-(--yd)", flat ? tileSize(stop) : padSize(stop))} style={vars}>
      {flat ? (
        <WorldLink
          {...shared}
          tone={tone}
          className={cn(
            "size-full min-h-0 p-0 text-(length:--type-title)",
            stop.kind === "level" && stop.state === "todo" && "text-on-night-muted! ring-1 ring-star-dim ring-inset",
            stop.kind === "duel" && !stop.next && "ring-1 ring-star-dim ring-inset",
            // The resting ring of the next stop is a pseudo-element, so the focus outline can sit clear outside it.
            stop.next && "after:pointer-events-none after:absolute after:-inset-1.5 after:rounded-2xl after:border-2 after:border-glow after:content-[''] focus-visible:outline-offset-10!",
          )}
        >
          {stop.kind === "level" ? (
            <span aria-hidden="true">{stop.index}</span>
          ) : stop.kind === "duel" ? (
            <BossStill planetId={planetId} chapter={chapter} state="shadow" className="size-12" />
          ) : (
            <BossStill planetId={planetId} chapter={chapter} state={stop.state === "defeated" ? "defeated" : "active"} className="size-21" />
          )}
        </WorldLink>
      ) : (
        <Link
          {...shared}
          transitionTypes={["world-in"]}
          data-icon-host=""
          className="group absolute inset-0 grid place-items-center rounded-[50%] no-underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-glow"
        >
          {/* Ge-chan stands on the next stop and the boss stands on his own: neither carries a badge. */}
          {stop.next || stop.kind === "boss" ? null : (
            <span
              aria-hidden="true"
              className={cn(
                "grid h-7 min-w-10 place-items-center rounded-[50%] px-2 text-(length:--type-label) font-bold shadow-md transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-0",
                stop.state === "done" || stop.state === "scored" ? "bg-on-night text-night-deep" : "bg-night text-on-night ring-1 ring-gold-deep",
              )}
            >
              {stop.kind === "level" ? stop.index : <BossStill planetId={planetId} chapter={chapter} state="shadow" className="size-7" />}
            </span>
          )}
        </Link>
      )}
      <Label stop={stop} side={stop.label.phone} className="lg:hidden" />
      <Label stop={stop} side={stop.label.desktop} className="hidden lg:block" />
    </li>
  );
}

const sides: Record<LabelSide, string> = {
  left: "right-full mr-3 text-right",
  right: "left-full ml-3",
  below: "top-full left-1/2 mt-2 -translate-x-1/2 text-center",
};

function Label({ stop, side, className }: { stop: TrailStop; side: LabelSide; className: string }) {
  const boss = stop.kind === "boss";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute z-0 leading-snug",
        boss ? "w-30" : side === "below" ? "w-32" : "w-max max-w-40",
        side === "below" ? "" : "top-1/2 -translate-y-1/2",
        sides[side],
        // Over the ground (painted or the flat backdrop's bright horizon) every label sits on an opaque plaque.
        "rounded-lg bg-night px-2.5 py-1.5 shadow-lg",
        side === "below" && "mt-1",
        className,
      )}
    >
      <span className={cn("block text-(length:--type-label)", (boss || stop.next) && "font-[650] text-(length:--type-label)", !stop.next && !boss && stop.state === "todo" && "text-on-night-muted")}>
        {stop.title}
      </span>
      {stop.note ? <span className="block text-(length:--type-micro) text-on-night-muted">{stop.note}</span> : null}
      {stop.stars > 0 ? <Stars earned={stop.stars} size={14} className={cn("mt-0.5", side === "left" && "justify-end")} /> : null}
    </span>
  );
}
