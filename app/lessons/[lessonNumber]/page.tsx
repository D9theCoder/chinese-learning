import { notFound } from "next/navigation";
import { cache } from "react";
import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { LessonReader } from "@/components/lessons/LessonReader";
import { getLessonTranslations } from "@/lib/learning/translations";
import { parseLessonNumber } from "@/lib/corpus/ids";
import { withoutHiddenContent } from "@/lib/lessons/hidden-sections";

export const dynamic = "force-dynamic";

const readLesson = cache(async (lessonNumber: string) => {
  const language = await requestLanguage();
  const number = parseLessonNumber(lessonNumber);
  if (number === null) notFound();
  const repository = await getRepository();
  const source = await repository.getLesson(number, language);
  if (!source) notFound();
  return { repository, lesson: withoutHiddenContent(source, language), language };
});

export async function generateMetadata({ params }: { params: Promise<{ lessonNumber: string }> }) {
  const { lesson } = await readLesson((await params).lessonNumber);
  return { title: `Lesson ${lesson.lesson_number}: ${lesson.title.zh}` };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ lessonNumber: string }>;
}) {
  const { lessonNumber } = await params;
  const { repository, lesson, language } = await readLesson(lessonNumber);
  const [envelope, nextLesson] = await Promise.all([
    repository.envelope(lesson, {
      extraction_status: lesson.extraction.status,
    }),
    repository.getLesson(Number(lesson.lesson_number) + 1, language),
  ]);
  return (
    <LessonReader
      lesson={lesson}
      revision={envelope.corpus_revision}
      translations={getLessonTranslations(lesson.id, language)}
      hasNextLesson={Boolean(nextLesson)}
    />
  );
}
