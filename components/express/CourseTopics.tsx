"use client";

import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { useLiveQuery } from "dexie-react-hooks";
import { StatusMark } from "@/components/ui/status-mark";
import { Seal } from "@/components/ui/seal";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { db } from "@/lib/storage/db.client";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useT } from "@/lib/i18n/LanguageProvider";
import { expressUrl } from "@/lib/express/routes";
import type { Course } from "@/lib/express/types";
import { cn } from "cn";
import {
  ExpressLoading,
  ExpressMenu,
  Failure,
  PageHeading,
  expressMenuCopyClass,
  expressMenuTitleClass,
} from "./express-shared";
import { useResource } from "./use-resource";

export type TopicsResponse = {
  course: Course;
  topics: {
    id: string;
    title: string;
    description: string;
    order?: number;
    count: number;
    sentenceCount: number;
    wordCount: number;
  }[];
};

const expressMenuRowExpressUpcomingClass =
  "flex min-h-22 items-center gap-5 py-5.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] last:border-b-0 [a&:hover]:bg-vocabulary-hover [a&:focus-visible]:[outline-offset:-5px] max-[420px]:py-5 max-[420px]:px-(--express-menu-inset) max-[420px]:gap-2.5 active:[transform:scale(0.98)] [transition-property:background-color,_border-color,_color,_opacity,_transform] [transition-duration:var(--motion-feedback)] [transition-timing-function:var(--motion-ease-out)]";

const topicStopRowClass =
  "flex min-h-22 items-center gap-4 py-5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border transition-colors duration-(--motion-feedback) ease-(--motion-ease-out) last:border-b-0 hover:bg-vocabulary-hover focus-visible:outline-offset-[-5px] active:[transform:scale(0.98)] max-xs:gap-2.5";

/** One HSK collection as a numerically ordered route of stamped stops. */
export function CourseTopics({ courseId }: { courseId: string }) {
  const t = useT();
  const resource = useResource<TopicsResponse>(expressUrl({ kind: "courseTopics", course: courseId }));
  const value = resource.value?.data;
  useScrollMemory(Boolean(value));

  const completedTopicRoutes = useLiveQuery(async () => {
    try {
      const prefix = `/express/topics/${courseId}/`;
      const all = await db.collectionPractice.toArray();
      const done = new Set<string>();
      for (const session of all) {
        if (session.id.startsWith(prefix) && session.entryIds.length > 0 && session.answers.length >= session.entryIds.length) {
          done.add(session.id.slice(prefix.length));
        }
      }
      return done;
    } catch {
      return new Set<string>();
    }
  }, [courseId]);

  const orderedTopics = value
    ? [...value.topics].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  return (
    <>
      <PageHeading
        title={value ? t("HSK {level}", { level: value.course.level }) : t("HSK topics")}
        description={t("Follow the stops in order, or open any topic to explore one entry at a time.")}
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
              {orderedTopics.map((topic, idx) => {
                const stopNumber = topic.order ?? idx + 1;
                const isStamped = completedTopicRoutes?.has(topic.id) ?? false;
                const detailText = [
                  topic.sentenceCount ? t("{count} sentences", { count: topic.sentenceCount }) : "",
                  topic.wordCount ? t("{count} words", { count: topic.wordCount }) : "",
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <Link
                    key={topic.id}
                    href={`/express/topics/${courseId}/${topic.id}`}
                    className={topicStopRowClass}
                  >
                    <span
                      className="shrink-0 w-10 h-10 grid place-items-center border border-rule rounded-(--radius-cell) text-(length:--type-label) font-semibold text-primary tabular-nums"
                      aria-hidden="true"
                    >
                      {isStamped ? <Seal data-size="sm" /> : stopNumber}
                    </span>
                    <span className={expressMenuCopyClass}>
                      <span className="flex flex-wrap items-center gap-2">
                        <span className={cn(expressMenuTitleClass, "express-menu-title")}>
                          {stopNumber}. {topic.title}
                        </span>
                        {isStamped ? (
                          <StatusMark state="done"><T>Completed</T></StatusMark>
                        ) : null}
                      </span>
                      <span className="block express-menu-description">{topic.description}</span>
                      {detailText ? (
                        <span className="text-muted-foreground text-(length:--type-label) mt-[5px]">
                          {detailText}
                        </span>
                      ) : null}
                    </span>
                    <ChevronRightIcon size={20} className="shrink-0 text-primary" aria-hidden="true" />
                  </Link>
                );
              })}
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
      <span className="small muted"><T>Upcoming</T></span>
    </div>
  );
}
