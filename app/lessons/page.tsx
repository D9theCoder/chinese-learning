import Link from "next/link";
import { getRepository } from "@/lib/corpus/repository.server";
import { LessonCatalog } from "@/components/lessons/LessonCatalog";
import { LessonsHero } from "@/components/lessons/LessonsHero";
import { Badge } from "@/components/ui/badge";
import { ListCard } from "@/components/ui/list-card";
export const dynamic = "force-dynamic";
export const metadata = { title: "Your lessons" };
export default async function LessonsPage() {
  const repository = await getRepository();
  const lessons = await repository.listLessons();
  return (
    <>
      <LessonsHero lessons={lessons} />
      <LessonCatalog lessons={lessons} />
      <div className="section-heading">
        <h2>Language points</h2>
      </div>
      {repository.book.appendices.map((appendix) => (
        <ListCard className="lesson-catalog-entry" key={appendix.id}>
        <Link
          className="lesson-row"
          href={`/appendices/${appendix.id}`}
        >
          <div className="lesson-row-body">
            <div lang="zh-Hans">{appendix.title}</div>
            <Badge variant="secondary" className="status status-warning">{appendix.completeness}</Badge>
            <p className="small muted">
              The source includes the beginning of this summary.
            </p>
          </div>
        </Link>
        </ListCard>
      ))}
    </>
  );
}
