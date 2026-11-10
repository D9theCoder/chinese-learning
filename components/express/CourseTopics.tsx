"use client";
import { Badge } from "@/components/ui/badge";
import { T } from "@/components/ui/T";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useT } from "@/lib/i18n/LanguageProvider";
import { expressUrl } from "@/lib/express/routes";
import type { Course } from "@/lib/express/types";
import { cn } from "cn";
import { ExpressLoading, ExpressMenu, Failure, MenuRow, PageHeading, expressMenuCopyClass, expressMenuTitleClass } from "./express-shared";
import { useResource } from "./use-resource";

export type TopicsResponse = {
  course: Course;
  topics: {
    id: string;
    title: string;
    description: string;
    count: number;
    sentenceCount: number;
    wordCount: number;
  }[];
};

const expressMenuRowExpressUpcomingClass =
  "flex min-h-22 items-center gap-5 py-5.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] last:border-b-0 [a&:hover]:bg-vocabulary-hover [a&:focus-visible]:[outline-offset:-5px] max-[420px]:py-5 max-[420px]:px-(--express-menu-inset) max-[420px]:gap-2.5 active:[transform:scale(0.98)] [transition-property:background-color,_border-color,_color,_opacity,_transform] [transition-duration:var(--motion-feedback)] [transition-timing-function:var(--motion-ease-out)]";

/** One HSK collection and its curated topics. */
export function CourseTopics({ courseId }: { courseId: string }) {
  const t = useT();
  const resource = useResource<TopicsResponse>(expressUrl({ kind: "courseTopics", course: courseId }));
  const value = resource.value?.data;
  useScrollMemory(Boolean(value));
  return (
    <>
      <PageHeading
        title={value ? t("HSK {level}", { level: value.course.level }) : t("HSK topics")}
        description={t("Choose what you want to say.")}
        back={{ href: "/express/topics", label: t("All HSK levels") }}
      />
      {resource.error ? (
        <Failure message={resource.error} retry={resource.retry} />
      ) : !value ? (
        <ExpressLoading />
      ) : (
        <>
          {value.course.status === "upcoming" ? (
            <StudyEmpty>
              <h2><T>Upcoming</T></h2>
              <p><T>This level has no published material yet.</T></p>
            </StudyEmpty>
          ) : (
            <ExpressMenu>
              {value.topics.map((topic) => (
                <MenuRow
                  key={topic.id}
                  featured={topic.id === "essentials"}
                  href={`/express/topics/${courseId}/${topic.id}`}
                  title={topic.title}
                  description={topic.description}
                  detail={[
                    topic.sentenceCount ? t("{count} sentences", { count: topic.sentenceCount }) : "",
                    topic.wordCount ? t("{count} words", { count: topic.wordCount }) : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                />
              ))}
            </ExpressMenu>
          )}
        </>
      )}
    </>
  );
}

/** Placeholder row for an HSK level the app has not curated yet. */
export function UpcomingCourseRow({ level }: { level: number }) {
  return (
    <div className={cn(expressMenuRowExpressUpcomingClass, "express-menu-row express-upcoming")}>
      <span className={expressMenuCopyClass}>
        <span className={cn(expressMenuTitleClass, "express-menu-title")}><T>HSK</T> {level}</span>
        <span className="block express-menu-description"><T>Material has not been curated yet.</T></span>
      </span>
      <Badge variant="secondary"><T>Upcoming</T></Badge>
    </div>
  );
}
