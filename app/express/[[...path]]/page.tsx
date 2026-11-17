import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExpressPage, ExpressLoading } from "@/components/express/ExpressPage";
import { WorldMap } from "@/components/express/world/WorldMap";
import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService } from "@/lib/express/projection.server";
import { categoryLabels, type GrammarCategory } from "@/lib/express/types";
import { isExpressPagePath, parseWorldPath } from "@/lib/express/routes";
import planetFile from "@/lib/express/world/planets.json";
import { text } from "@/lib/corpus/content";

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const path = (await params).path ?? [];
  const world = parseWorldPath(path);
  if (world?.kind === "planet") {
    const planet = planetFile.planets.find((entry) => entry.id === world.planetId);
    return { title: planet ? `${planet.title} · Express Learn` : "Express Learn" };
  }
  if (!path.length) return { title: "Express Learn" };
  if (path[0] === "flagged") return { title: "Flagged material · Express Learn" };
  let title = path[0] === "lessons" ? "By lesson"
    : path[0] === "words" ? "Word list"
    : categoryLabels[path[1] as GrammarCategory] ?? "Grammar";
  if (path.length > 1) {
    try {
      const source = await getExpressSource();
      if (path[0] === "lessons") {
        const book = source.catalog.books[0];
        const lessonNumber = Number(path[1]);
        const chapter = book?.chapters.find((item) => item.lessonNumber === lessonNumber);
        if (book && chapter) {
          const lesson = await (await source.repository(book.id)).getLesson(chapter.lessonNumber);
          if (lesson) title = `Lesson ${chapter.lessonNumber}: ${lesson.title.zh}`;
        }
      } else if (path[0] === "words") {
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
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path ?? [];
  const world = parseWorldPath(path);
  if (world) {
    const knownPlanet = planetFile.planets.some((entry) => entry.id === world.planetId);
    if (!knownPlanet) notFound();
    if (world.kind === "planet") {
      return <Suspense fallback={<ExpressLoading />}><WorldMap planetId={world.planetId} /></Suspense>;
    }
    notFound();
  }
  if (!isExpressPagePath(path)) notFound();
  return <Suspense fallback={<ExpressLoading />}><ExpressPage key={path.join("/")} path={path} /></Suspense>;
}
