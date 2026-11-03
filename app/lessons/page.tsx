import Link from "next/link";
import { getRepository } from "@/lib/corpus/repository.server";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { LessonsHero } from "@/components/lessons/LessonsHero";
import { Badge } from "@/components/ui/badge";
import { ListCard } from "@/components/ui/list-card";
import { lessonEntryClass, lessonRowClass } from "@/components/lessons/lesson-row-styles";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your lessons" };
export default async function LessonsPage() {
  const repository = await getRepository();
  const lessons = await repository.listLessons();
  return (
    <>
      <LessonsHero lessons={lessons} />
      <LessonCatalog lessons={lessons} />
      <div className="mt-[30px] mb-1.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0">Language points</h2>
      </div>
      {repository.book.appendices.map((appendix) => (
        <ListCard className={lessonEntryClass} key={appendix.id}>
          <Link className={lessonRowClass} href={`/appendices/${appendix.id}`}>
            <div className="min-w-0 flex-1">
              <div lang="zh-Hans">{appendix.title}</div>
              <Badge variant="secondary" className="status status-warning">
                {appendix.completeness}
              </Badge>
              <p className="text-(length:--type-label) text-muted-foreground">
                The source includes the beginning of this summary.
              </p>
            </div>
          </Link>
        </ListCard>
      ))}
    </>
  );
}
