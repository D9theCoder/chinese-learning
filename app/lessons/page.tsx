import { getRepository } from "@/lib/corpus/repository.server";
import { requestLanguage } from "@/lib/i18n/server";
import { buildLessonLevels } from "@/lib/lessons/hsk-levels";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { LessonsHero } from "@/components/lessons/LessonsHero";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your lessons" };

export default async function LessonsPage() {
  const repository = await getRepository();
  const lessons = await repository.listLessons(await requestLanguage());
  const levels = buildLessonLevels([
    {
      id: repository.book.id,
      title: repository.book.title,
      lessons,
      appendices: repository.book.appendices,
    },
  ]);

  return (
    <>
      <LessonsHero levels={levels} />
      <LessonCatalog levels={levels} />
    </>
  );
}
