"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { BossArt } from "@/components/express/world/art/BossArt";
import { BossShadow } from "@/components/express/world/art/boss-shadow/BossShadow";
import { GeChanSprite } from "@/components/express/world/art/ge-chan/GeChanSprite";
import { WorldLink } from "@/components/express/world/ui/controls";
import { Stars } from "@/components/express/world/ui/Stars";
import { trailPath, type LabelSide, type Trail as TrailModel, type TrailLayout, type TrailStop } from "@/lib/express/world/trail";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";

type Vars = CSSProperties & Record<`--${string}`, string>;

const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * A region's trail: one tile per level and shadow duel, climbing a scrolling
 * stage to the boss. Positions are percents across and pixels down, so the
 * same model draws the phone's zigzag and the wide screen's diagonal (the
 * layouts are in `lib/express/world/trail.ts`). Stops are links in order from
 * the first level up; the next stop is gold, with Ge-chan beside it.
 */
export function Trail({ trail, hook }: { trail: TrailModel; hook: string }) {
  const t = useT();
  const scroller = useRef<HTMLDivElement>(null);
  const nextIndex = Math.max(0, trail.stops.findIndex((stop) => stop.next));
  const anchorIndex = trail.nextKey ? nextIndex : trail.stops.length - 1;

  useEffect(() => {
    const box = scroller.current;
    if (!box || box.scrollHeight <= box.clientHeight + 1) return;
    const layout = window.matchMedia(DESKTOP_QUERY).matches ? trail.desktop : trail.phone;
    const point = layout.points[anchorIndex];
    if (point) box.scrollTop = Math.max(0, point.y - box.clientHeight * 0.55);
  }, [trail.phone, trail.desktop, anchorIndex]);

  const anchor = trail.stops[anchorIndex];
  const geSide = anchor?.kind === "boss" ? "left" : "right";
  const stageVars: Vars = { "--hm": `${trail.phone.height}px`, "--hd": `${trail.desktop.height}px` };

  return (
    <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_20px,black_calc(100%-20px),transparent)] lg:[mask-image:none]">
      <div className="relative h-(--hm) w-full lg:h-(--hd)" style={stageVars}>
        <Route layout={trail.phone} trail={trail} className="lg:hidden" />
        <Route layout={trail.desktop} trail={trail} className="hidden lg:block" />

        <ol aria-label={t("Path to the boss, from the first level up")} className="m-0 list-none p-0">
          {trail.stops.map((stop, index) => (
            <Stop key={stop.key} stop={stop} phone={trail.phone.points[index]} desktop={trail.desktop.points[index]} />
          ))}
        </ol>

        {anchor ? (
          <div
            data-ge-chan-group=""
            className={cn(
              "pointer-events-none absolute left-(--gxm) top-(--gym) z-10 -translate-y-full",
              geSide === "left" && "-translate-x-full",
              "lg:left-[3%] lg:top-[max(var(--gyd),400px)] lg:translate-x-0",
            )}
            style={
              {
                "--gxm": `calc(${trail.phone.points[anchorIndex].x}% ${geSide === "left" ? "-" : "+"} ${anchor.kind === "boss" ? 58 : 48}px)`,
                "--gym": `${trail.phone.points[anchorIndex].y + 30}px`,
                "--gyd": `${trail.desktop.points[anchorIndex].y + 60}px`,
              } as Vars
            }
          >
            <p className="relative m-0 mb-3 hidden w-[min(300px,24vw)] rounded-2xl bg-on-night px-4 py-3 text-(length:--type-label) leading-snug text-night before:absolute before:-bottom-1.5 before:left-12 before:size-3 before:rotate-45 before:bg-on-night before:content-[''] lg:block">
              {hook}
            </p>
            <GeChanSprite
              ground="night"
              mood={trail.cleared ? "cheer" : "neutral"}
              className="aspect-[2/3] h-24 w-auto lg:ml-6 lg:h-[clamp(200px,34dvh,300px)]"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

/** The route behind the tiles: solid gold up to the next stop, dashed beyond. */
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

function Stop({ stop, phone, desktop }: { stop: TrailStop; phone: { x: number; y: number }; desktop: { x: number; y: number } }) {
  const vars: Vars = { "--xm": `${phone.x}%`, "--ym": `${phone.y}px`, "--xd": `${desktop.x}%`, "--yd": `${desktop.y}px` };
  const tone = stop.kind === "boss" ? "boss" : stop.next ? "gold" : stop.state === "done" ? "paper" : "night";
  return (
    <li className={cn("absolute left-(--xm) top-(--ym) -translate-x-1/2 -translate-y-1/2 lg:left-(--xd) lg:top-(--yd)", tileSize(stop))} style={vars}>
      <WorldLink
        href={stop.href}
        tone={tone}
        aria-label={stop.name}
        data-stop={stop.kind}
        data-state={stop.state}
        {...(stop.next ? { "aria-current": "step" as const } : {})}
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
          <BossShadow className="size-11" />
        ) : (
          <BossArt state={stop.state === "defeated" ? "defeated" : "idle"} className="size-20" />
        )}
      </WorldLink>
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
