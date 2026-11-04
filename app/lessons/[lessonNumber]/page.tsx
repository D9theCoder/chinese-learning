import { notFound } from "next/navigation";
import { cache } from "react";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { LessonReader } from "@/components/lessons/LessonReader";
import { getLessonTranslations } from "@/lib/learning/translations";
export const dynamic = "force-dynamic";
const readLesson = cache(async (lessonNumber: string) => {
  const language = await requestLanguage();
  if (!/^[1-9]\d?$/.test(lessonNumber)) notFound();
  const repository = await getRepository();
  const lesson = await repository.getLesson(Number(lessonNumber), language);
  if (!lesson) notFound();
  return { repository, lesson, language };
});

export async function generateMetadata({ params }: { params: Promise<{ lessonNumber: string }> }) {
  const { lesson } = await readLesson((await params).lessonNumber);
  return { title: `Lesson ${lesson.lesson_number}: ${lesson.title.zh}` };
}
export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonNumber: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { lessonNumber } = await params;
  const { repository, lesson, language } = await readLesson(lessonNumber);
  const envelope = await repository.envelope(lesson, {
    extraction_status: lesson.extraction.status,
  });
  return (
    <LessonReader
      lesson={lesson}
      revision={envelope.corpus_revision}
      translations={getLessonTranslations(lesson.id, language)}
      initialMode={(await searchParams).view === "source" ? "source" : "learning"}
    />
  );
}
