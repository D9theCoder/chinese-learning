"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { cn } from "cn";
import { globeFor } from "@/components/express/world/stage/biomes";
import { removeAnchor, setAnchor, useGlobeFailed, useStageStatus } from "@/components/express/world/stage/planet-anchors";

/**
 * A planet as a 3D globe. The element is only an anchor: the world stage
 * paints the globe in its canvas at this box (the sphere fills the box; halo
 * and ring reach past it). Without WebGL, or while its surface map cannot
 * load, the planet's rendered still shows here instead.
 */
export function PlanetGlobe({
  planetId,
  locked = false,
  hidden = false,
  className,
  style,
}: {
  planetId: string;
  locked?: boolean;
  hidden?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const status = useStageStatus();
  // Without WebGL, or while the planet's surface map has not loaded (offline), its still stands in.
  const mapFailed = useGlobeFailed(planetId);
  const still = status === "failed" || mapFailed;

  useEffect(() => {
    const element = anchor.current;
    return () => {
      if (element) removeAnchor(element);
    };
  }, []);
  useEffect(() => {
    if (anchor.current) setAnchor(anchor.current, { planetId, locked, hidden });
  }, [planetId, locked, hidden]);

  return (
    <span ref={anchor} aria-hidden="true" data-planet-globe={planetId} className={cn("block", className)} style={style}>
      {still ? <PlanetStill planetId={planetId} className={cn("size-full", locked && "opacity-60 grayscale-[60%]", hidden && "opacity-0")} /> : null}
    </span>
  );
}

/** The planet's rendered still: thumbnails, and the globe without WebGL. */
export function PlanetStill({ planetId, className }: { planetId: string; className?: string }) {
  // A fixed, pre-sized asset: next/image's optimiser would add nothing.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={globeFor(planetId).still} alt="" aria-hidden="true" width={256} height={256} decoding="async" draggable={false} className={cn("block", className)} />;
}
