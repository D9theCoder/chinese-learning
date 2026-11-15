import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExpressPage, ExpressLoading } from "@/components/express/ExpressPage";
import { getExpressSource } from "@/lib/express/catalog.server";
import { createExpressService } from "@/lib/express/projection.server";
import { categoryLabels, type GrammarCategory } from "@/lib/express/types";
import { isExpressPagePath } from "@/lib/express/routes";
import { text } from "@/lib/corpus/content";

export async function generateMetadata({ params, searchParams }: {
  params: Promise<{ path?: string[] }>;
  searchParams: Promise<{ book?: string }>;
}) {
  const path = (await params).path ?? [];
  if (!path.length) return { title: "Express Learn" };
  if (path[0] === "flagged") return { title: "Flagged material · Express Learn" };
  let title = path[0] === "lessons" ? "By lesson"
    : path[0] === "words" ? "Word list"
    : path[0] === "topics" ? "Specialized HSK topics"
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
      } else if (path[0] === "topics") {
        const course = source.catalog.courses.find((course) => course.id === path[1]);
        const topic = course?.status === "published" && source.catalog.topics.find((topic) =>
          topic.courseId === course.id && topic.id === path[2] && topic.status === "published");
        if (course) title = topic ? `${topic.title} · HSK ${course.level}` : `HSK ${course.level} topics`;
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
  if (!isExpressPagePath(path)) notFound();
  return <Suspense fallback={<ExpressLoading />}><ExpressPage key={path.join("/")} path={path} /></Suspense>;
}
