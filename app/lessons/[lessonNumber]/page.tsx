import { notFound } from "next/navigation";
import { cache } from "react";
import { requestLanguage } from "@/lib/i18n/server";
import { corpusRoot, getLibrary } from "@/lib/corpus/repository.server";
import { LessonReader } from "@/components/lessons/LessonReader";
import { getLessonTranslations } from "@/lib/learning/translations";
import { parseLessonSlug } from "@/lib/corpus/ids";
import { withoutHiddenContent } from "@/lib/lessons/hidden-sections";
import { withMountedRecordings } from "@/lib/corpus/audio.server";
import { withSuggestedAnswers } from "@/lib/exercises/answer-key";
import { hskLevelOf } from "@/lib/lessons/books";

export const dynamic = "force-dynamic";

// The segment is a number for the first book and a lesson ID for the others.
const readLesson = cache(async (slug: string) => {
  const language = await requestLanguage();
  const lessonId = parseLessonSlug(slug);
  if (lessonId === null) notFound();
  const library = await getLibrary();
  const repository = library.repositoryOf(lessonId);
  const source = await library.getLesson(lessonId, language);
  if (!repository || !source) notFound();
  const lesson = withSuggestedAnswers(
    await withMountedRecordings(corpusRoot, withoutHiddenContent(source, language)),
    await repository.getAnswerKey(),
  );
  return { repository, lesson, language };
});

export async function generateMetadata({ params }: { params: Promise<{ lessonNumber: string }> }) {
  const { lesson } = await readLesson((await params).lessonNumber);
  return { title: `HSK ${hskLevelOf(lesson.id)} Lesson ${lesson.lesson_number}: ${lesson.title.zh}` };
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
