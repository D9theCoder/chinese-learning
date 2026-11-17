import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExpressPage, ExpressLoading } from "@/components/express/ExpressPage";
import { WorldPlayerRoute } from "@/components/express/world/player/WorldPlayerRoute";
import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService } from "@/lib/express/projection.server";
import { categoryLabels, type GrammarCategory } from "@/lib/express/types";
import { isExpressPagePath, isWorldPlayerPath, parseWorldPath } from "@/lib/express/routes";
import { regionKey } from "@/lib/express/world/planets";
import { text } from "@/lib/corpus/content";

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const path = (await params).path ?? [];
  if (!path.length) return { title: "Express Learn" };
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
  if (isWorldPlayerPath(path)) {
    const world = parseWorldPath(path);
    if (world && (world.kind === "level" || world.kind === "assessment" || world.kind === "boss")) {
      return (
        <Suspense fallback={<ExpressLoading />}>
          <WorldPlayerRoute key={path.join("/")} route={world} />
        </Suspense>
      );
    }
  }
  if (!isExpressPagePath(path)) notFound();
  return <Suspense fallback={<ExpressLoading />}><ExpressPage key={path.join("/")} path={path} /></Suspense>;
}
