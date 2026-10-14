import type { LessonSummary } from "@/lib/corpus/repository";
import { Icon } from "@/components/layout/Icon";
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
            <div className="small">
              {lesson.sectionCount} sections · {lesson.vocabularyCount}{" "}
              vocabulary entries · Extraction:{" "}
              {lesson.extraction.status.replaceAll("_", " ")}
            </div>
          </div>
          <Icon name="arrow" />
        </a>
      ))}
    </div>
  );
}
