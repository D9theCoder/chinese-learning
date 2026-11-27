import { Suspense, ViewTransition, type ReactNode } from "react";
import { notFound, redirect } from "next/navigation";
import { ExpressPage, ExpressLoading } from "@/components/express/ExpressPage";
import { RegionScreen } from "@/components/express/world/region/RegionScreen";
import { StarChart } from "@/components/express/world/chart/StarChart";
import { Landing } from "@/components/express/world/landing/Landing";
import { WorldPlayerRoute } from "@/components/express/world/player/WorldPlayerRoute";
import { WorldLoading } from "@/components/express/world/stage/WorldStageHost";
import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService } from "@/lib/express/projection.server";
import { categoryLabels, type GrammarCategory } from "@/lib/express/types";
import { isExpressPagePath, isStarChartPath, isWorldPlayerPath, parseWorldPath, resolveExpressEntry } from "@/lib/express/routes";
import { readRegionContent } from "@/lib/express/world/content.server";
import { regionKey } from "@/lib/express/world/planets";
import planetFile from "@/lib/express/world/planets.json";
import { text } from "@/lib/corpus/content";

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const path = (await params).path ?? [];
  const world = parseWorldPath(path);
  if (world) {
    const planet = planetFile.planets.find((entry) => entry.id === world.planetId);
    if (!planet) return { title: "Express Learn" };
    if (world.kind === "planet" || planet.status === "locked") {
      return { title: `${planet.title} · Express Learn` };
    }
    if (world.kind === "region") {
      try {
        const content = await readRegionContent(world.planetId, world.order);
        return {
          title: content
            ? `${content.title} · ${planet.title} · Express Learn`
            : `Chapter ${world.order} · ${planet.title} · Express Learn`,
        };
      } catch {
        return { title: `Chapter ${world.order} · ${planet.title} · Express Learn` };
      }
    }
  }
  if (!path.length) return { title: "Express Learn" };
  if (isStarChartPath(path)) return { title: "Star chart · Express Learn" };
  if (isWorldPlayerPath(path)) {
    const world = parseWorldPath(path);
    if (world && (world.kind === "level" || world.kind === "assessment" || world.kind === "boss")) {
      const regionLabel = regionKey(world.order).toUpperCase();
      const nodeLabel =
        world.kind === "boss"
          ? "Boss challenge"
          : world.kind === "assessment"
            ? `Assessment ${world.index}`
            : `Level ${world.index}`;
      return { title: `${regionLabel} · ${nodeLabel} · Express Learn` };
    }
  }
  if (path[0] === "flagged") return { title: "Flagged material · Express Learn" };
  let title = path[0] === "words" ? "Word list"
    : categoryLabels[path[1] as GrammarCategory] ?? "Grammar";
  if (path.length > 1) {
    try {
      const source = await getExpressSource();
      if (path[0] === "words") {
        const book = source.catalog.books.find((book) => book.id === path[1]);
        const chapter = book?.chapters.find((chapter) => String(chapter.lessonNumber) === path[2]);
        if (book && chapter) {
          const lesson = await (await source.repository(book.id)).getLesson(chapter.lessonNumber);
          if (lesson) title = `Chapter ${chapter.lessonNumber} words: ${lesson.title.zh}`;
        }
      } else if (path[0] === "grammar" && path[2]) {
        const book = (await searchParams).book ?? source.catalog.books[0]?.id ?? "";
        const entry = await (await createExpressService(source)).grammarDetail(book, path[1], path[2]);
        title = `${text(entry.record.topic_zh) ?? "Grammar point"} · ${title}`;
      }
    } catch {
      // Metadata must not prevent the material screen's connection/retry flow.
    }
  }
  return { title: `${title} · Express Learn` };
}
/**
 * A world screen enters and leaves with the camera: deeper screens (chart to
 * planet to region to level) dive in, back controls pull out, and anything else
 * (browser history) crossfades. The sky behind lives in the layout and keeps
 * running underneath.
 */
function WorldScreen({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "world-in": "world-in", "world-out": "world-out", default: "world-fade" }}
      exit={{ "world-in": "world-in", "world-out": "world-out", default: "world-fade" }}
      default="none"
    >
      <Suspense fallback={<WorldLoading />}>{children}</Suspense>
    </ViewTransition>
  );
}

const firstPublishedPlanetId = planetFile.planets.find((planet) => planet.status === "published")?.id ?? null;

export default async function Page({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ item?: string | string[] }>;
}) {
  const path = (await params).path ?? [];
  if (isStarChartPath(path)) {
    return <WorldScreen key={`world:${path.join("/")}`}><StarChart currentPlanetId={firstPublishedPlanetId ?? "hsk-1"} /></WorldScreen>;
  }
  const rawItem = (await searchParams).item;
  const itemId = typeof rawItem === "string" ? rawItem : Array.isArray(rawItem) ? (rawItem[0] ?? null) : null;
  const entry = resolveExpressEntry(path, itemId, firstPublishedPlanetId);
  if (entry.kind === "redirect") redirect(entry.href);
  if (entry.kind === "map") {
    return <WorldScreen key={`world:${path.join("/")}`}><Landing planetId={entry.planetId} /></WorldScreen>;
  }
  if (isWorldPlayerPath(path)) {
    const world = parseWorldPath(path);
    if (world && (world.kind === "level" || world.kind === "assessment" || world.kind === "boss")) {
      return (
        <WorldScreen key={`world:${path.join("/")}`}>
          <WorldPlayerRoute key={path.join("/")} route={world} />
        </WorldScreen>
      );
    }
  }
  const world = parseWorldPath(path);
  if (world) {
    const planet = planetFile.planets.find((entry) => entry.id === world.planetId);
    if (!planet) notFound();
    if (world.kind === "planet" && planet.status === "published") {
      return <WorldScreen key={`world:${path.join("/")}`}><Landing planetId={world.planetId} /></WorldScreen>;
    }
    // A locked planet cannot be entered: the star chart explains it.
    if (planet.status === "locked") redirect("/express/chart");
    if (world.kind === "region") {
      const source = await getExpressSource();
      const totalRegions = planet.bookIds.reduce(
        (sum, id) => sum + (source.catalog.books.find((book) => book.id === id)?.chapters.length ?? 0),
        0,
      );
      if (world.order > totalRegions) notFound();
      return (
        <WorldScreen key={`world:${path.join("/")}`}>
          <RegionScreen planetId={world.planetId} order={world.order} />
        </WorldScreen>
      );
    }
    notFound();
  }
  if (!isExpressPagePath(path)) notFound();
  return <Suspense fallback={<ExpressLoading />}><ExpressPage key={path.join("/")} path={path} /></Suspense>;
}
