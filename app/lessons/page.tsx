import { getRepository } from "@/lib/corpus/repository.server";
import { requestLanguage } from "@/lib/i18n/server";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { LessonsHero } from "@/components/lessons/LessonsHero";
import { Badge } from "@/components/ui/badge";
import { LessonEntry, LessonRow } from "@/components/lessons/LessonRow";
import { T } from "@/components/ui/T";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your lessons" };
export default async function LessonsPage() {
  const repository = await getRepository();
  const lessons = await repository.listLessons(await requestLanguage());
  return (
    <>
      <LessonsHero lessons={lessons} />
      <LessonCatalog lessons={lessons} />
      <div className="mt-[30px] mb-1.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0"><T>Language points</T></h2>
      </div>
      {repository.book.appendices.map((appendix) => (
        <LessonEntry key={appendix.id}>
          <LessonRow href={`/appendices/${appendix.id}`}>
            <div className="min-w-0 flex-1">
              <div lang="zh-Hans">{appendix.title}</div>
              <Badge variant="secondary" className="status status-warning">
                {appendix.completeness}
              </Badge>
              <p className="text-(length:--type-label) text-muted-foreground">
                <T>The source includes the beginning of this summary.</T>
              </p>
            </div>
          </LessonRow>
        </LessonEntry>
      ))}
    </>
  );
}
