"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Starfield } from "@/components/express/world/ui/Starfield";
import { useT } from "@/lib/i18n/LanguageProvider";
import { parseWorldPath } from "@/lib/express/routes";
import { backdropArt, paintedPlanets, screenArt } from "@/lib/express/world/art";
import { motionAllowed } from "@/lib/express/world/motion";
import { regionKey } from "@/lib/express/world/planets";
import planetFile from "@/lib/express/world/planets.json";
import { biomeFor, groundBackdrop } from "./biomes";
import { setStageStatus, useStreetOverride } from "./planet-anchors";
import type { StageScene, WorldStage } from "./world-stage";

const firstPlanet = planetFile.planets.find((planet) => planet.status === "published")?.id ?? null;

/** Which sky a path shows; null for the paper pages (Word list, Grammar, Flagged). */
export function sceneForPath(pathname: string | null): StageScene | null {
  if (!pathname) return null;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "express") return null;
  const path = segments.slice(1);
  // A planet's landing is its country map, on the planet's own ground sky.
  if (!path.length) return { kind: "ground", planetId: firstPlanet };
  if (path.length === 1 && path[0] === "chart") return { kind: "chart" };
  const world = parseWorldPath(path);
  if (!world) return null;
  if (world.kind === "planet") return { kind: "ground", planetId: world.planetId };
  // A region stands on its ground; its levels, duels and boss in its chapter's scene.
  return world.kind === "region"
    ? { kind: "ground", planetId: world.planetId }
    : { kind: "street", planetId: world.planetId, chapter: regionKey(world.order) };
}

/** The painted files a path will need, known before any stage code has loaded. */
export function artForPath(pathname: string | null): string[] {
  const scene = sceneForPath(pathname);
  if (!scene || scene.kind === "chart" || !scene.planetId) return [];
  const { planetId } = scene;
  if (scene.kind === "street") return screenArt({ kind: "lesson", planetId, chapter: scene.chapter });
  const world = parseWorldPath((pathname ?? "").split("/").filter(Boolean).slice(1));
  return world?.kind === "region"
    ? screenArt({ kind: "trail", planetId, chapter: regionKey(world.order) })
    : screenArt({ kind: "map", planetId });
}

const requestedArt = new Set<string>();
/** Puts the pictures in the browser's cache while the code that draws them is still loading. */
function loadArtAhead(urls: readonly string[]) {
  for (const url of urls) {
    if (requestedArt.has(url)) continue;
    requestedArt.add(url);
    // Read to the end, or the browser may drop the download.
    fetch(url).then((response) => response.arrayBuffer()).catch(() => requestedArt.delete(url));
  }
}

/** True on a planet's landing (`/express` or `/express/<planet>`). */
function isLandingPath(pathname: string | null) {
  const segments = (pathname ?? "").split("/").filter(Boolean);
  if (segments[0] !== "express") return false;
  if (segments.length === 1) return true;
  return segments.length === 2 && parseWorldPath(segments.slice(1))?.kind === "planet";
}

const sceneKey = (scene: StageScene) =>
  scene.kind === "chart" ? "chart" : `${scene.kind}:${scene.planetId ?? ""}:${scene.kind === "street" ? (scene.chapter ?? "") : ""}`;
function sceneFromKey(key: string): StageScene {
  if (key === "chart") return { kind: "chart" };
  const [kind, planetId, chapter] = key.split(":");
  if (kind === "street") return { kind, planetId: planetId || null, chapter: chapter || undefined };
  return { kind: kind === "ground" ? "ground" : "orbit", planetId: planetId || null };
}

/** The loading state of a world screen: the sky stays, nothing else flashes in. */
export function WorldLoading() {
  const t = useT();
  return <div role="status" aria-label={t("Loading Express Learn")} className="flex-1" />;
}

/**
 * Keeps the world stage (the living sky) mounted behind every Express world
 * screen, so moving between screens animates one continuous sky instead of
 * cutting to a new page. Paper pages render without it.
 */
export function WorldStageHost({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const routeScene = sceneForPath(pathname);
  useEffect(() => {
    const art = artForPath(pathname);
    if (!art.length) return;
    loadArtAhead(art);
    void (art.length > 1 ? import("./painted/layer") : import("./painted/backdrop")).catch(() => {});
  }, [pathname]);
  const override = useStreetOverride();
  if (!routeScene) return children;
  // The arrival scene plays on a planet's landing, in the planet's street.
  const scene: StageScene =
    override && isLandingPath(pathname) && routeScene.kind !== "chart" && routeScene.planetId === override
      ? { kind: "street", planetId: override }
      : routeScene;
  return (
    <div className="world-host relative isolate flex flex-1 flex-col">
      <WorldSky scene={scene} />
      <div className="relative z-[1] flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function WorldSky({ scene }: { scene: StageScene }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<WorldStage | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const latest = useRef(scene);
  const applyMotion = useRef<() => void>(() => {});

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    import("./world-stage")
      .then(({ createWorldStage }) => {
        if (cancelled || !canvas.current) return;
        const created = createWorldStage(canvas.current);
        if (!created) {
          setStatus("failed");
          return;
        }
        stage.current = created;
        // `?worldClock=12.5` freezes the sky at that second (screenshots and tests).
        const frozen = Number.parseFloat(new URLSearchParams(window.location.search).get("worldClock") ?? "");
        const media = window.matchMedia("(prefers-reduced-motion: reduce)");
        const apply = () => {
          created.setMotion(motionAllowed() && !Number.isFinite(frozen));
          created.setAmbient(true);
        };
        applyMotion.current = apply;
        created.setScene(latest.current, { instant: true });
        apply();
        if (Number.isFinite(frozen)) created.setClock(frozen);
        const onPointer = (event: PointerEvent) => {
          if (event.pointerType !== "mouse") return;
          created.setPointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
        };
        media.addEventListener("change", apply);
        window.addEventListener("pointermove", onPointer, { passive: true });
        const celebrations = new MutationObserver(apply);
        celebrations.observe(document.documentElement, { attributes: true, attributeFilter: ["data-celebrations"] });
        setStatus("ready");
        cleanup = () => {
          media.removeEventListener("change", apply);
          window.removeEventListener("pointermove", onPointer);
          celebrations.disconnect();
          created.dispose();
          stage.current = null;
        };
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, []);

  useEffect(() => setStageStatus(status), [status]);
  useEffect(() => () => setStageStatus("none"), []);

  const key = sceneKey(scene);
  useEffect(() => {
    const next = sceneFromKey(key);
    latest.current = next;
    stage.current?.setScene(next);
  }, [key]);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-clip bg-night-deep" data-world-stage={status}>
      {/* The sky stays the size of the screen while a long page (results, an
          answer key) scrolls over it, so the street never slides out of view.
          The large viewport unit stays put as a phone's address bar comes and
          goes, so the canvas is not resized and repainted mid-scroll. */}
      <div className="sticky top-0 h-full max-h-lvh">
        {status === "failed" ? (
          scene.kind === "street" && scene.planetId && paintedPlanets.has(scene.planetId) ? (
            // Without WebGL a lesson still stands in its chapter: the painting itself.
            <Image src={backdropArt(scene.planetId, scene.chapter ?? "r01")} alt="" fill unoptimized className="object-cover object-[50%_55%] brightness-75" data-ground-backdrop="" />
          ) : scene.kind === "ground" || scene.kind === "street" ? (
            <GroundBackdrop planetId={scene.planetId} />
          ) : (
            <Starfield className="absolute inset-0 size-full" />
          )
        ) : null}
        <canvas
          ref={canvas}
          className="absolute inset-0 block size-full opacity-0 transition-opacity duration-700 ease-out data-[ready]:opacity-100"
          data-ready={status === "ready" ? "" : undefined}
        />
      </div>
    </div>
  );
}

/** A planet's ground sky without the live stage: its sky, glow and ridges. */
function GroundBackdrop({ planetId }: { planetId: string | null }) {
  const colours = groundBackdrop(biomeFor(planetId).ground);
  return (
    <div className="absolute inset-0" style={{ background: colours.sky }} data-ground-backdrop="">
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[38%] w-full">
        <path d="M0 14 C10 8 18 11 27 7 C37 3 46 10 56 8 C67 6 75 2 86 7 C92 9 96 8 100 6 V30 H0 Z" fill={colours.far} />
        <path d="M0 21 C9 17 17 20 28 16 C39 13 47 19 59 17 C70 15 80 12 90 16 C95 18 98 17 100 16 V30 H0 Z" fill={colours.near} />
      </svg>
    </div>
  );
}
