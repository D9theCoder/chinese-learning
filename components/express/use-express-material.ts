"use client";
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { db } from "@/lib/storage/db.client";
import { expressUrl, type ExpressResource } from "@/lib/express/routes";
import {
  type BrowsePage,
  type ExpressOverview,
  type GrammarCategory,
  type LearningEntry,
} from "@/lib/express/types";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { useResource } from "./use-resource";
import type { TopicsResponse } from "./CourseTopics";

export type ExpressMaterial = ReturnType<typeof useExpressMaterial>;

/** Data loading, paging and filter state for one Express material route. */
export function useExpressMaterial({ path, overview }: { path: string[]; overview: ExpressOverview }) {
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const routeParams = new URLSearchParams(search);
  routeParams.delete("resumeStudy");
  routeParams.delete("practice");
  const currentRoute = routeParams.size ? `${pathname}?${routeParams}` : pathname;
  const practiceActive = search.get("practice") === "1";
  const branch = path[0];
  const bookId = branch === "words" ? path[1] : (search.get("book") ?? overview.books[0]?.id ?? "");
  const book = overview.books.find((book) => book.id === bookId);
  const chapterNumber = branch === "words" ? Number(path[2]) : Number(search.get("lesson")) || undefined;
  const chapter = book?.chapters.find((item) => item.lessonNumber === chapterNumber);
  const category = path[1] as GrammarCategory;
  const grammarDetail = branch === "grammar" && path.length === 3;
  const [query, setQuery] = useState(search.get("q") ?? "");
  const [pages, setPages] = useState<{
    scope: string;
    entries: LearningEntry[];
    available: number;
    next: string | null;
    revision: string;
    expressRevision: string;
  } | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [resume, setResume] = useState<{ route: string; itemId?: string } | null>(null);
  useEffect(() => {
    let active = true;
    if (!search.has("resumeStudy") || practiceActive) return;
    void db.studyDestinations
      .get("express")
      .then((saved) => {
        if (active)
          setResume({ route: currentRoute, itemId: saved?.href === currentRoute ? saved.itemId : undefined });
      })
      .catch(() => {
        if (active) setResume({ route: currentRoute });
      });
    return () => {
      active = false;
    };
  }, [currentRoute, practiceActive, search]);
  const params = new URLSearchParams({ limit: "50" });
  if (branch !== "topics") params.set("book", bookId);
  if (chapterNumber) params.set("lesson", String(chapterNumber));
  if (branch === "grammar") params.set("category", category);
  if (search.get("q")) params.set("q", search.get("q")!);
  const scope = `${path.join("/")}?${params}`;
  if (cursor) params.set("after", cursor);
  const target: ExpressResource =
    branch === "words"
      ? { kind: "words" }
      : branch === "topics"
        ? { kind: "topicEntries", course: path[1], topic: path[2] }
        : grammarDetail
          ? { kind: "grammarDetail", category, id: path[2] }
          : { kind: "grammar" };
  const resource = useResource<BrowsePage | LearningEntry>(expressUrl(target, params));
  const topicResource = useResource<TopicsResponse>(
    branch === "topics" ? expressUrl({ kind: "courseTopics", course: path[1] }) : null,
  );
  const topic = topicResource.value?.data.topics.find((item) => item.id === path[2]);
  const detail = grammarDetail && resource.value ? (resource.value.data as LearningEntry) : null;
  const [lastResource, setLastResource] = useState<typeof resource.value>();
  if (resource.value && resource.value !== lastResource && !grammarDetail) {
    setLastResource(resource.value);
    const data = resource.value.data as BrowsePage;
    setPages((previous) => ({
      scope,
      entries:
        cursor && previous?.scope === scope
          ? [
              ...previous.entries,
              ...data.entries.filter(
                (entry) =>
                  !previous.entries.some(
                    (old) =>
                      old.locator.bookId === entry.locator.bookId &&
                      old.locator.itemId === entry.locator.itemId,
                  ),
              ),
            ]
          : data.entries,
      next: data.next_cursor,
      available: data.available,
      revision: resource.value!.corpus_revision,
      expressRevision: resource.value!.express_revision,
    }));
  }
  const current = pages?.scope === scope ? pages : null;
  const resumeItem = resume?.route === currentRoute ? resume.itemId : undefined;
  const restoringPages = Boolean(
    search.has("resumeStudy") &&
    !practiceActive &&
    (!resume ||
      (resumeItem &&
        current &&
        !current.entries.some((entry) => entry.locator.itemId === resumeItem) &&
        current.next)),
  );
  if (restoringPages && resumeItem && current?.next && resource.value && cursor !== current.next)
    setCursor(current.next);
  const flaggedOnly = search.get("flagged") === "1";
  function setFlaggedOnly(value: boolean) {
    updateFilter("flagged", value ? "1" : "");
  }
  const study = useStudyMarks(current?.entries.map((entry) => entry.locator.itemId) ?? []);
  const displayed =
    current?.entries.filter((entry) => !flaggedOnly || study.marks[entry.locator.itemId]?.flagged) ?? [];
  useScrollMemory(Boolean(current || detail));
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(search.toString());
    next.delete("practice");
    next.delete("resumeStudy");
    if (value && value !== "all") next.set(key, value);
    else next.delete(key);
    setCursor(null);
    router.replace(`/express/${path.join("/")}${next.size ? `?${next}` : ""}`, { scroll: false });
  }
  return {
    pathname,
    router,
    search,
    currentRoute,
    practiceActive,
    branch,
    bookId,
    book,
    chapterNumber,
    chapter,
    category,
    grammarDetail,
    query,
    setQuery,
    setPages,
    setCursor,
    current,
    detail,
    topic,
    topicLevel: topicResource.value?.data.course.level,
    resource,
    flaggedOnly,
    setFlaggedOnly,
    displayed,
    study,
    restoringPages,
    updateFilter,
  };
}
