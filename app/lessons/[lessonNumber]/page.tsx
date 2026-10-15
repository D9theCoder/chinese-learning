import { notFound } from "next/navigation";
import { getRepository } from "@/lib/corpus/repository.server";
import { LessonReader } from "@/components/lessons/LessonReader";
import { getLessonTranslations } from "@/lib/learning/translations";
export const dynamic = "force-dynamic";
export default async function LessonPage({
  params,
  searchParams,
}: {
  params: Promise<{ lessonNumber: string }>;
  searchParams: Promise<{ view?: string }>;
}) {
  const { lessonNumber } = await params;
  if (!/^[1-9]\d?$/.test(lessonNumber)) notFound();
  const repository = await getRepository();
  const lesson = await repository.getLesson(Number(lessonNumber));
  if (!lesson) notFound();
  const envelope = await repository.envelope(lesson, {
    extraction_status: lesson.extraction.status,
  });
  return (
    <LessonReader
      lesson={lesson}
      revision={envelope.corpus_revision}
      translations={getLessonTranslations(lesson.id)}
      initialMode={(await searchParams).view === "source" ? "source" : "learning"}
    />
  );
}
