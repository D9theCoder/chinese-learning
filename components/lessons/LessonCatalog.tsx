import type { LessonSummary } from "@/lib/corpus/repository";
import { Icon } from "@/components/layout/Icon";
import { Badge } from "@/components/ui/badge";
export function LessonCatalog({
  lessons,
  limit,
}: {
  lessons: LessonSummary[];
  limit?: number;
}) {
  return (
    <div>
      {(limit ? lessons.slice(0, limit) : lessons).map((lesson) => (
        <a
          className="lesson-row"
          href={`/lessons/${lesson.lesson_number}`}
          key={lesson.id}
        >
          <span className="lesson-number">{lesson.lesson_number}</span>
          <div className="lesson-row-body">
            <div className="zh" lang="zh-Hans">
              {lesson.title.zh}
            </div>
            <div className="small">
              {lesson.title.en ?? "English title not supplied"}
            </div>
            {lesson.extraction.status !== "completed" ? (
              <Badge variant="secondary" className="status status-warning">
                Extraction {lesson.extraction.status.replaceAll("_", " ")}
              </Badge>
            ) : null}
          </div>
          <Icon name="arrow" />
        </a>
      ))}
    </div>
  );
}
