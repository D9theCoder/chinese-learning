import { requestLanguage } from "@/lib/i18n/server";
import { getRepository } from "@/lib/corpus/repository.server";
import { getQuizSource } from "@/lib/quiz/source.server";
import { chapterSummary } from "@/lib/quiz/deck";
import { QuizSetup } from "@/components/quiz/QuizSetup";
export const dynamic = "force-dynamic";
export const metadata = { title: "Quiz" };
export default async function Page() {
  const language = await requestLanguage();
  const [lessons, source] = await Promise.all([(await getRepository()).listLessons(language), getQuizSource(language)]);
  const chapters = lessons.map((lesson) => chapterSummary(source, {
    lessonNumber: lesson.lesson_number, titleZh: lesson.title.zh, titleEn: lesson.title.en ?? null,
  }));
  return <QuizSetup chapters={chapters} />;
}
