"use client";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Bookmark, ChevronRight, Languages, List, MessagesSquare, Search } from "lucide-react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/storage/db.client";
import { characters, object, text } from "@/lib/corpus/content";
import {
  categoryLabels,
  type BrowsePage,
  type Course,
  type ExpressEnvelope,
  type ExpressOverview,
  type GrammarCategory,
  type LearningEntry,
} from "@/lib/express/types";
import { VocabularyList } from "@/components/vocabulary/VocabularyList";
import { SourceContent } from "@/components/lessons/SourceContent";
import { SourceDetails } from "@/components/lessons/SourceDetails";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/layout/Icon";
import { Card } from "@/components/ui/card";
import { HubTile } from "@/components/ui/hub-tile";
import { vocabularyMark, grammarMark, topicsMark } from "@/components/ui/hub-glyphs.generated";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LabeledField } from "@/components/ui/labeled-field";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyAlert } from "@/components/ui/study-alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PronunciationNotice, PronunciationProvider, SoundButton } from "./Pronunciation";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useScrollMemory } from "./use-scroll-memory";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { useWritingProgress, getWordWritingStatus } from "@/lib/progress/writing";
import {
  CharacterPracticeLinks,
  StudyActions,
  WritingBadge,
  WritingStatusKey,
} from "@/components/progress/StudyProgress";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { useStudyDestination } from "@/lib/navigation/use-study-destination";
import { cachedSource } from "@/lib/storage/source-cache";
import { cn } from "@/lib/utils";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { studyState } from "@/components/ui/study-state";
import { WordListCard } from "@/components/express/WordListCard";
import { useLanguage, useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

function ExpressMenu({ className, ...props }: ComponentProps<typeof Card>) {
  return <Card className={cn("data-[slot=card]:[--express-menu-inset:24px] data-[slot=card]:block data-[slot=card]:overflow-hidden data-[slot=card]:p-0 data-[slot=card]:gap-0 data-[slot=card]:mb-6.5 max-[420px]:data-[slot=card]:[--express-menu-inset:18px]", className)} {...props} />;
}

const expressControlsClass =
  "grid [grid-template-columns:minmax(0,_1fr)] gap-4 py-5 px-0 [border-block:1px_solid_var(--border)] lg:[grid-template-columns:minmax(0,_1fr)_minmax(0,_1fr)] lg:gap-6";

const expressEntryFooterClass = "flex justify-between items-center flex-wrap gap-y-2 gap-x-5 mt-2";

const expressGrammarDetailClass =
  "data-[slot=card]:p-6 data-[slot=card]:gap-3 data-[slot=card]:[overflow-wrap:anywhere] data-[slot=card]:min-w-0 max-[420px]:data-[slot=card]:py-5 max-[420px]:data-[slot=card]:px-4.5";

const expressGrammarExampleClass = "py-5 px-0 border-b border-b-vocabulary-border last:border-b-0";

const expressHubMenuClass =
  "grid gap-3.5 mb-6.5 md:[grid-template-columns:minmax(0,_1.15fr)_minmax(0,_1fr)] md:[grid-template-rows:1fr_1fr]";

const expressMenuCopyClass = "flex flex-1 min-w-0 flex-col items-start gap-[3px] [overflow-wrap:anywhere]";

const expressMenuIconClass = "shrink-0 text-primary w-11 h-11 grid place-items-center max-[420px]:w-7.5";

const expressMenuRowExpressUpcomingClass =
  "flex min-h-22 items-center gap-5 py-5.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] last:border-b-0 [a&:hover]:bg-vocabulary-hover [a&:focus-visible]:[outline-offset:-5px] max-[420px]:py-5 max-[420px]:px-(--express-menu-inset) max-[420px]:gap-2.5 active:[transform:scale(0.98)] [transition-property:background-color,_border-color,_color,_opacity,_transform] [transition-duration:var(--motion-feedback)] [transition-timing-function:var(--motion-ease-out)]";

const expressMenuTitleClass = "text-(length:--type-section) font-[650] leading-[1.4] text-primary";

const expressWayfindingClass = "flex items-center justify-between flex-wrap gap-y-1 gap-x-3 m-0 max-md:gap-1";

const CollectionPractice = dynamic(() => import("./CollectionPractice"));
const FlaggedMaterial = dynamic(() => import("./FlaggedMaterial"));

function useResource<T>(url: string | null) {
  // null while loading; otherwise the response for `url`, either data or a failure.
  const [resource, setResource] = useState<
    { url: string; value: ExpressEnvelope<T> } | { url: string; error: string; status?: number } | null
  >(null);
  const [retry, setRetry] = useState(0);
  const refreshRequest = useRef(false);
  const { language } = useLanguage();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const refresh = refreshRequest.current;
    refreshRequest.current = false;
    cachedSource(url, { refresh })
      .then(async (response) => {
        const value = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted)
            setResource({
              url,
              error:
                response.status === 503
                  ? "The private source is unavailable. Check your connection and source mount, then retry."
                  : (value.error ?? "This material is unavailable."),
              status: response.status,
            });
        } else if (!controller.signal.aborted) setResource({ url, value });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setResource({
            url,
            error: "Express Learn needs a connection to your private source. Reconnect and retry.",
          });
      });
    return () => controller.abort();
  }, [url, retry, language]);
  const settled = resource?.url === url ? resource : null;
  return {
    value: settled && "value" in settled ? settled.value : undefined,
    error: settled && "error" in settled ? settled.error : undefined,
    status: settled && "error" in settled ? settled.status : undefined,
    retry: () => {
      refreshRequest.current = true;
      setResource(null);
      setRetry((value) => value + 1);
    },
  };
}

export function ExpressLoading() {
  const t = useT();
  return (
    <div className="grid gap-4 max-w-225 express-loading" role="status" aria-label={t("Loading Express Learn")}>
      <Skeleton className="express-title-skeleton" />
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  );
}
function Failure({ message, retry, children }: { message: string; retry: () => void; children?: ReactNode }) {
  return (
    <StudyAlert variant="error">
      <p><T>{message}</T></p>
      <Button variant="secondary" onClick={retry}>
        <T>Retry</T>
      </Button>
      {children}
    </StudyAlert>
  );
}
function MenuRow({
  href,
  title,
  description,
  detail,
  icon,
  featured = false,
}: {
  href: string;
  title: string;
  description?: ReactNode;
  detail?: string;
  icon?: ReactNode;
  featured?: boolean;
}) {
  return (
    <Link
      className={`flex min-h-22 items-center gap-5 py-5.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] last:border-b-0 [a&:hover]:bg-vocabulary-hover [a&:focus-visible]:[outline-offset:-5px] max-[420px]:py-5 max-[420px]:px-(--express-menu-inset) max-[420px]:gap-2.5 active:[transform:scale(0.98)] [transition-property:background-color,_border-color,_color,_opacity,_transform] [transition-duration:var(--motion-feedback)] [transition-timing-function:var(--motion-ease-out)] express-menu-row${featured ? " express-featured" : ""}`}
      href={href}
    >
      {icon && <span className={cn(expressMenuIconClass, "express-menu-icon")}>{icon}</span>}
      <span className={expressMenuCopyClass}>
        <span
          className={cn(expressMenuTitleClass, "express-menu-title")}
          lang={/\p{Script=Han}/u.test(title) ? "zh-Hans" : undefined}
        >
          {title}
        </span>
        {description && <span className="block express-menu-description">{description}</span>}
        {detail && (
          <span className="text-muted-foreground text-(length:--type-label) mt-[5px]">{detail}</span>
        )}
      </span>
      <ChevronRight size={20} aria-hidden="true" />
    </Link>
  );
}
function PageHeading({
  title,
  description,
  back,
}: {
  title: string;
  description?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <>
      {back && (
        <div className={expressWayfindingClass}>
          <Button asChild variant="link">
            <Link href={back.href}>
              <Icon name="back" />
              {back.label}
            </Link>
          </Button>
          <Button asChild variant="link">
            <Link href="/vocabulary">
              <Search size={17} aria-hidden="true" />
              <T>Search source</T>
            </Link>
          </Button>
        </div>
      )}
      <div className="mb-7.5 max-md:mb-3.5 page-intro express-intro">
        <h1 lang={/\p{Script=Han}/u.test(title) ? "zh-Hans" : undefined}>{title}</h1>
        {description && <p>{description}</p>}
      </div>
    </>
  );
}

export function ExpressPage({ path }: { path: string[] }) {
  if (path[0] === "flagged" && path.length === 1) return <FlaggedMaterial />;
  return <ExpressCatalogPage path={path} />;
}
function ExpressCatalogPage({ path }: { path: string[] }) {
  const t = useT();
  const overview = useResource<ExpressOverview>("/api/corpus/express");
  useScrollMemory(Boolean(overview.value && path.length <= 1));
  const preferences = useLiveQuery(() => db.preferences.toArray());
  const classes = [
    "express-page",
    preferences?.find((item) => item.id === "meanings")?.value === false ? "hide-meanings" : "",
    preferences?.find((item) => item.id === "pinyin")?.value === false ? "hide-pinyin" : "",
    preferences?.find((item) => item.id === "fontSize")?.value === "large" ? "font-large" : "",
  ].join(" ");
  return (
    <div className={classes}>
      {overview.error ? (
        <>
          <PageHeading title={t("Express Learn")} />
          <Failure message={overview.error} retry={overview.retry} />
        </>
      ) : !overview.value ? (
        <ExpressLoading />
      ) : (
        <ExpressSurface path={path} overview={overview.value.data} />
      )}
    </div>
  );
}
function ExpressSurface({ path, overview }: { path: string[]; overview: ExpressOverview }) {
  const t = useT();
  const router = useRouter();
  if (!path.length) {
    // When configuration publishes exactly one HSK level, its topics are one
    // step away; the complete level view stays at /express/topics.
    const publishedCourses = overview.courses.filter((course) => course.status === "published");
    const hskHref =
      publishedCourses.length === 1 ? `/express/topics/${publishedCourses[0].id}` : "/express/topics";
    const hskDescription =
      publishedCourses.length === 1
        ? `Everyday Chinese, curated from your textbook. Start with HSK ${publishedCourses[0].level}.`
        : t("Useful Chinese for everyday situations.");
    return (
      <>
        <PageHeading title={t("Express Learn")} description={t("A few words. A useful pattern. Something to say.")} />
        <div className={cn(expressHubMenuClass, "express-hub-menu")}>
          <HubTile
            featured
            href="/express/words"
            title={t("Word list")}
            icon={<List aria-hidden="true" />}
            glyph={vocabularyMark}
            description={t("Find a word, chapter by chapter.")}
            detail={t("{words} words · {chapters} chapters", { words: overview.coverage.words, chapters: overview.books.reduce((sum, book) => sum + book.chapters.length, 0) })}
          />
          <HubTile
            href="/express/grammar"
            title={t("Grammar")}
            icon={<Languages aria-hidden="true" />}
            glyph={grammarMark}
            description={t("Understand how words fit together.")}
            detail={t("{count} points · Word, phrase & sentence", { count: overview.coverage.grammar - overview.coverage.unclassified })}
          />
          <HubTile
            href={hskHref}
            title={t("Specialized HSK topics")}
            icon={<MessagesSquare aria-hidden="true" />}
            glyph={topicsMark}
            description={hskDescription}
            detail={
              publishedCourses.length === 1
                ? `App-curated collections · HSK ${publishedCourses[0].level}`
                : t("App-curated collections")
            }
          />
        </div>
        <Button asChild variant="link">
          <Link href="/vocabulary">
            <Search size={18} aria-hidden="true" />
            <T>Search source</T>
          </Link>
        </Button>
        <Button asChild variant="link">
          <Link href="/express/flagged">
            <Bookmark size={18} aria-hidden="true" />
            <T>Flagged material</T>
          </Link>
        </Button>
      </>
    );
  }
  if (path[0] === "words" && path.length === 1)
    return (
      <>
        <PageHeading
          title={t("Word list")}
          description={t("Every source word, in chapter order.")}
          back={{ href: "/express", label: t("Express Learn") }}
        />
        <div className={cn(expressControlsClass, "express-controls")}>
          <LabeledField label={t("Jump to chapter")} htmlFor="express-chapter-jump">
            <Select value="" onValueChange={(value) => router.push(`/express/words/${value}`)}>
              <SelectTrigger id="express-chapter-jump">
                <SelectValue placeholder={t("Choose a chapter")} />
              </SelectTrigger>
              <SelectContent>
                {overview.books.flatMap((book) =>
                  book.chapters.map((chapter) => (
                    <SelectItem key={chapter.lessonId} value={`${book.id}/${chapter.lessonNumber}`}>
                      <T>Chapter</T> {chapter.lessonNumber} · {text(chapter.title.zh)}
                    </SelectItem>
                  )),
                )}
              </SelectContent>
            </Select>
          </LabeledField>
        </div>
        {overview.books.map((book) => (
          <section key={book.id} className="express-book">
            <h2>{book.title}</h2>
            <ExpressMenu>
              {book.chapters.map((chapter) => (
                <MenuRow
                  key={chapter.lessonId}
                  href={`/express/words/${book.id}/${chapter.lessonNumber}`}
                  title={`Chapter ${chapter.lessonNumber}`}
                  description={
                    <>
                      <span className="zh" lang="zh-Hans">
                        {text(chapter.title.zh)}
                      </span>
                      {text(chapter.title.pinyin) && (
                        <span className="pinyin">
                          <PinyinText>{text(chapter.title.pinyin)}</PinyinText>
                        </span>
                      )}
                      <span className="meaning">{text(chapter.title.en)}</span>
                    </>
                  }
                  detail={t("{count} words", { count: chapter.wordCount })}
                />
              ))}
            </ExpressMenu>
          </section>
        ))}
      </>
    );
  if (path[0] === "grammar" && path.length === 1)
    return (
      <>
        <PageHeading
          title={t("Grammar")}
          description={t("Find the pattern behind the sentence.")}
          back={{ href: "/express", label: t("Express Learn") }}
        />
        <ExpressMenu>
          {overview.categories.map((category) => (
            <MenuRow
              key={category.id}
              href={`/express/grammar/${category.id}?book=${overview.books[0]?.id ?? ""}`}
              title={category.title}
              description={
                {
                  word: t("How an individual word is used."),
                  phrase: t("How words combine into a phrase."),
                  sentence: t("Word order, questions, and sentence patterns."),
                }[category.id]
              }
              detail={t("{count} points", { count: category.count })}
            />
          ))}
        </ExpressMenu>
        {overview.coverage.unclassified > 0 && (
          <p className="small muted">
            <T params={{ count: overview.coverage.unclassified }}>{"{count} further points await classification and remain in the source reader."}</T>
          </p>
        )}
      </>
    );
  if (path[0] === "topics" && path.length === 1)
    return (
      <>
        <PageHeading
          title={t("Specialized HSK topics")}
          description={t("Choose a collection, then a situation you want to explore.")}
          back={{ href: "/express", label: t("Express Learn") }}
        />
        <ExpressMenu>
          {overview.courses.map((course) =>
            course.status === "published" ? (
              <MenuRow
                key={course.id}
                href={`/express/topics/${course.id}`}
                title={`HSK ${course.level}`}
                description={t("Everyday Chinese, curated from your textbook.")}
                detail={t("{collections} collections · {entries} source entries", { collections: course.topicCount, entries: course.entryCount })}
              />
            ) : (
              <div
                className={cn(expressMenuRowExpressUpcomingClass, "express-menu-row express-upcoming")}
                key={course.id}
              >
                <span className={expressMenuCopyClass}>
                  <span className={cn(expressMenuTitleClass, "express-menu-title")}><T>HSK</T> {course.level}</span>
                  <span className="block express-menu-description"><T>Material has not been curated yet.</T></span>
                </span>
                <Badge variant="secondary"><T>Upcoming</T></Badge>
              </div>
            ),
          )}
        </ExpressMenu>
      </>
    );
  if (path[0] === "topics" && path.length === 2) return <CourseTopics courseId={path[1]} />;
  return (
    <PronunciationProvider>
      <MaterialSurface path={path} overview={overview} />
    </PronunciationProvider>
  );
}

type TopicsResponse = {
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
function CourseTopics({ courseId }: { courseId: string }) {
  const t = useT();
  const resource = useResource<TopicsResponse>(`/api/corpus/express/topics/${encodeURIComponent(courseId)}`);
  const value = resource.value?.data;
  useScrollMemory(Boolean(value));
  return (
    <>
      <PageHeading
        title={value ? `HSK ${value.course.level}` : t("HSK topics")}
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

function MaterialSurface({ path, overview }: { path: string[]; overview: ExpressOverview }) {
  const t = useT();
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
  const endpoint =
    branch === "words"
      ? "words"
      : branch === "topics"
        ? `topics/${encodeURIComponent(path[1])}/${encodeURIComponent(path[2])}`
        : grammarDetail
          ? `grammar/${category}/${encodeURIComponent(path[2])}`
          : "grammar";
  const resource = useResource<BrowsePage | LearningEntry>(`/api/corpus/express/${endpoint}?${params}`);
  const topicResource = useResource<TopicsResponse>(
    branch === "topics" ? `/api/corpus/express/topics/${encodeURIComponent(path[1])}` : null,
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
  const back =
    branch === "words"
      ? { href: "/express/words", label: t("All chapters") }
      : branch === "topics"
        ? {
            href: `/express/topics/${path[1]}`,
            label: topicResource.value ? `HSK ${topicResource.value.data.course.level} topics` : t("All topics"),
          }
        : grammarDetail
          ? { href: `/express/grammar/${category}?${search}`, label: categoryLabels[category] ?? t("Grammar") }
          : { href: "/express/grammar", label: t("All grammar") };
  const title =
    branch === "words"
      ? `Chapter ${path[2]}`
      : branch === "topics"
        ? (topic?.title ?? t("Topic material"))
        : grammarDetail
          ? (text(detail?.record.topic_zh) ?? t("Grammar"))
          : (categoryLabels[category] ?? t("Grammar"));
  const destinationError = useStudyDestination(
    (current || detail) && !practiceActive && !restoringPages
      ? { id: "express", href: currentRoute, label: title, itemId: detail?.locator.itemId }
      : null,
  );
  const practice = current ? (
    <CollectionPractice
      entries={current.entries}
      selection={displayed}
      revision={current.revision}
      expressRevision={current.expressRevision}
      route={currentRoute}
      title={title}
      active={practiceActive}
      onActiveChange={(active) =>
        router.replace(
          `${currentRoute}${active ? `${currentRoute.includes("?") ? "&" : "?"}practice=1` : ""}`,
          { scroll: false },
        )
      }
    />
  ) : null;
  return (
    <>
      <PageHeading
        title={title}
        description={
          branch === "words" && chapter ? (
            <>
              <span lang="zh-Hans">{text(chapter.title.zh)}</span>
              <span className="pinyin">
                <PinyinText>{text(chapter.title.pinyin)}</PinyinText>
              </span>
              <span className="meaning">{text(chapter.title.en)}</span>
            </>
          ) : detail ? (
            <span className={isPrintedPinyin(text(detail.record.topic_en)) ? "pinyin" : "meaning"}>
              <PinyinText>{text(detail.record.topic_en)}</PinyinText>
            </span>
          ) : (
            topic?.description
          )
        }
        back={back}
      />
      {!grammarDetail && !practiceActive && (
        <div className="relative express-material-tools">
          <details className="[border-block:1px_solid_var(--border)] py-1 express-tools">
            <summary>
              <T>Find and filter</T>
              <span className="font-normal small muted">
                {[
                  search.get("q") ? `“${search.get("q")}”` : "",
                  branch === "grammar" && chapterNumber ? `Chapter ${chapterNumber}` : "",
                  flaggedOnly ? t("Flagged only") : "",
                ]
                  .filter(Boolean)
                  .join(" · ") || "no filters"}
              </span>
            </summary>
            <div className={cn(expressControlsClass, "express-controls")}>
              {branch !== "topics" && book && (
                <LabeledField label={t("Chapter")} htmlFor="express-chapter">
                  <Select
                    value={String(chapterNumber ?? "all")}
                    onValueChange={(value) => {
                      if (branch === "words") router.push(`/express/words/${bookId}/${value}`);
                      else updateFilter("lesson", value);
                    }}
                  >
                    <SelectTrigger id="express-chapter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {branch === "grammar" && <SelectItem value="all"><T>All chapters</T></SelectItem>}
                      {book.chapters.map((chapter) => (
                        <SelectItem key={chapter.lessonId} value={String(chapter.lessonNumber)}>
                          <T>Chapter</T> {chapter.lessonNumber} · {text(chapter.title.zh)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </LabeledField>
              )}
              {branch === "grammar" && overview.books.length > 1 && (
                <LabeledField label={t("Book")} htmlFor="express-book">
                  <Select value={bookId} onValueChange={(value) => updateFilter("book", value)}>
                    <SelectTrigger id="express-book">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {overview.books.map((book) => (
                        <SelectItem key={book.id} value={book.id}>
                          {book.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </LabeledField>
              )}
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  updateFilter("q", query);
                }}
              >
                <LabeledField
                  label={branch === "words" ? t("Find in this chapter") : t("Find in this collection")}
                  htmlFor="express-query"
                >
                  <div className="flex gap-2 min-w-0 express-search">
                    <Input
                      id="express-query"
                      maxLength={100}
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder={t("Hanzi, pinyin, or English")}
                    />
                    <Button variant="secondary" type="submit" aria-label={t("Search this collection")}>
                      <Search size={18} aria-hidden="true" />
                    </Button>
                  </div>
                </LabeledField>
              </form>
              {(search.get("q") || flaggedOnly) && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    const next = new URLSearchParams(search);
                    next.delete("q");
                    next.delete("flagged");
                    setQuery("");
                    setCursor(null);
                    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
                  }}
                >
                  <T>Clear filters</T>
                </Button>
              )}
              <CheckboxField
                checked={flaggedOnly}
                disabled={study.isLoading || Boolean(study.error)}
                onCheckedChange={(checked) => setFlaggedOnly(checked === true)}
              >
                <T>Flagged only</T>
              </CheckboxField>
              {branch === "words" && <WritingStatusKey />}
            </div>
          </details>
          {practice}
        </div>
      )}
      {!grammarDetail && !practiceActive && branch !== "grammar" && <PronunciationNotice />}
      {study.error && <Failure message={study.error} retry={study.retry} />}
      {destinationError ? <StudyAlert variant="error">{destinationError}</StudyAlert> : null}
      {restoringPages ? (
        <p role="status" className="small muted">
          <T>Loading entries up to your saved place…</T>
        </p>
      ) : null}
      {resource.error && (
        <Failure message={resource.error} retry={resource.retry}>
          {resource.status === 409 && (
            <Button
              variant="link"
              onClick={() => {
                setCursor(null);
                setPages(null);
                resource.retry();
              }}
            >
              <T>Refresh collection</T>
            </Button>
          )}
        </Failure>
      )}
      {grammarDetail ? (
        detail ? (
          <GrammarDetail entry={detail} />
        ) : (
          !resource.error && <ExpressLoading />
        )
      ) : current ? (
        <>
          {practiceActive ? practice : null}
          {!practiceActive ? (
            <>
              <p className="small muted mt-5 mb-3 mx-0 tabular-nums" role="status">
                {flaggedOnly
                  ? study.isLoading
                    ? t("Reading saved flags…")
                    : study.error
                      ? t("Flag status unavailable")
                      : `${displayed.length} flagged · ${current.entries.length} loaded of ${current.available}`
                  : `${current.entries.length} of ${current.available}`}{" "}
                {branch === "words" ? "words" : branch === "grammar" ? "points" : "entries"}
                {search.get("q") ? ` matching “${search.get("q")}”` : ""}
              </p>
              {!current.entries.length ? (
                <StudyEmpty>
                  <h2><T>No matching entries</T></h2>
                  <p><T>Try another spelling or clear your search.</T></p>
                  {search.get("q") && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setQuery("");
                        updateFilter("q", "");
                      }}
                    >
                      <T>Clear search</T>
                    </Button>
                  )}
                </StudyEmpty>
              ) : flaggedOnly && study.isLoading ? (
                <Skeleton aria-label={t("Reading saved flags")} />
              ) : flaggedOnly && study.error ? null : !displayed.length ? (
                <StudyEmpty>
                  <h2><T>No flagged entries here</T></h2>
                  <p><T>Flag an entry to return to it here. Load more to check the rest of this collection.</T></p>
                  <Button variant="secondary" onClick={() => setFlaggedOnly(false)}>
                    <T>Show all entries</T>
                  </Button>
                </StudyEmpty>
              ) : branch === "words" ? (
                <WordGroups entries={displayed} revision={current.revision} returnTo={currentRoute} />
              ) : branch === "grammar" ? (
                <ExpressMenu>
                  {displayed.map((entry) => (
                    <div
                      className="pb-3 border-b border-b-border last:border-b-0 express-grammar-row"
                      key={entry.locator.itemId}
                    >
                      <MenuRow
                        href={`/express/grammar/${category}/${entry.locator.itemId}?${search}`}
                        title={text(entry.record.topic_zh) ?? t("Grammar point")}
                        description={
                          <span
                            className={isPrintedPinyin(text(entry.record.topic_en)) ? "pinyin" : "meaning"}
                          >
                            <PinyinText>{text(entry.record.topic_en)}</PinyinText>
                          </span>
                        }
                        detail={`Chapter ${entry.locator.lessonNumber}`}
                      />
                      <StudyActions
                        id={entry.locator.itemId}
                        label={text(entry.record.topic_zh) ?? "grammar point"}
                        mark={study.marks[entry.locator.itemId]}
                        unavailable={study.isLoading || Boolean(study.error)}
                        allowStudied
                      />
                    </div>
                  ))}
                </ExpressMenu>
              ) : (
                <TopicEntries entries={displayed} revision={current.revision} returnTo={currentRoute} />
              )}
              {current.next && (
                <Button
                  variant="secondary"
                  className="mt-6"
                  disabled={!resource.value}
                  onClick={() => setCursor(current.next)}
                >
                  {" "}
                  {resource.value ? t("Load more") : t("Loading…")}
                  <ArrowRight size={18} aria-hidden="true" />
                </Button>
              )}
            </>
          ) : null}
        </>
      ) : (
        !resource.error && <ExpressLoading />
      )}
    </>
  );
}

function WordGroups({
  entries,
  revision,
  returnTo,
}: {
  entries: LearningEntry[];
  revision: string;
  returnTo: string;
}) {
  const writing = useWritingProgress(entries.flatMap((entry) => characters(text(entry.record.hanzi) ?? "")));
  const study = useStudyMarks(entries.map((entry) => entry.locator.itemId));
  const groups = entries.reduce<{ id: string; title: string; entries: LearningEntry[] }[]>(
    (groups, entry) => {
      let group = groups[groups.length - 1];
      if (!group || group.id !== entry.locator.sectionId) {
        group = { id: entry.locator.sectionId, title: entry.group, entries: [] };
        groups.push(group);
      }
      group.entries.push(entry);
      return groups;
    },
    [],
  );
  return (
    <>
      {groups.map((group) => (
        <section className="express-word-group" key={group.id}>
          <h2>{group.title}</h2>
          <WordListCard>
            <VocabularyList
              pronunciation
              progressSnapshot={{ writing, study }}
              entries={group.entries.map((entry) => ({
                ...entry.record,
                source: entry.source,
                verification: entry.verification,
              }))}
              revision={revision}
              returnTo={returnTo}
              sourceLinks={Object.fromEntries(
                group.entries
                  .filter((entry) => entry.sourceHref)
                  .map((entry) => [entry.locator.itemId, entry.sourceHref!]),
              )}
            />
          </WordListCard>
        </section>
      ))}
    </>
  );
}
function TopicEntries({
  entries,
  revision,
  returnTo,
}: {
  entries: LearningEntry[];
  revision: string;
  returnTo: string;
}) {
  const t = useT();
  const study = useStudyMarks(entries.map((entry) => entry.locator.itemId));
  const { marks } = study;
  const writing = useWritingProgress(entries.flatMap((entry) => characters(text(entry.record.hanzi) ?? "")));
  const { progress } = writing;
  // Keep reviewed interleaving/order, including vocabulary in mixed collections.
  return (
    <div className="grid gap-4">
      {entries.map((entry) =>
        entry.locator.kind === "word" ? (
          <WordListCard key={entry.locator.itemId}>
            <VocabularyList
              pronunciation
              progressSnapshot={{ writing, study }}
              entries={[{ ...entry.record, source: entry.source, verification: entry.verification }]}
              revision={revision}
              returnTo={returnTo}
              sourceLinks={entry.sourceHref ? { [entry.locator.itemId]: entry.sourceHref } : {}}
            />
          </WordListCard>
        ) : (
          <Card
            className={cn(expressGrammarDetailClass, "express-sentence")}
            data-study-item={entry.locator.itemId}
            key={entry.locator.itemId}
          >
            {entry.context && entry.context.length > 0 && (
              <div className="bg-vocabulary-hover py-3 px-4 mb-2 rounded-(--radius) express-context">
                <span className="small muted"><T>Previous source turn</T></span>
                {entry.context.map((context) => (
                  <div key={context.locator.itemId}>
                    <p lang="zh-Hans">{text(context.record.hanzi)}</p>
                    <p className="pinyin">
                      <PinyinText>{text(context.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                    </p>
                    <p className="meaning">{context.english.text ?? t("Meaning not supplied")}</p>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-start justify-between gap-3.5 express-utterance">
              <div>
                <p className="zh" lang="zh-Hans">
                  {text(entry.record.hanzi)}
                </p>
                <p className="pinyin">
                  <PinyinText>{text(entry.record.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                </p>
              </div>
              <SoundButton id={entry.locator.itemId} hanzi={text(entry.record.hanzi) ?? ""} />
            </div>
            <p className="meaning">{entry.english.text ?? t("Meaning not supplied")}</p>
            <StudyActions
              id={entry.locator.itemId}
              label={text(entry.record.hanzi) ?? "sentence"}
              mark={marks[entry.locator.itemId]}
              unavailable={study.isLoading || Boolean(study.error)}
              allowStudied
            />
            <details className="mt-3.5 sentence-writing">
              <summary><T>Practice writing these characters</T></summary>
              <WritingBadge status={getWordWritingStatus(text(entry.record.hanzi) ?? "", progress)} />
              <CharacterPracticeLinks
                word={text(entry.record.hanzi) ?? ""}
                sourceId={entry.locator.itemId}
                returnTo={returnTo}
              />
            </details>
            <div className={expressEntryFooterClass}>
              <span className="small muted">
                <T>Chapter</T> {entry.locator.lessonNumber}
                {text(entry.record.speaker) ? ` · ${text(entry.record.speaker)}` : ""}
                {entry.english.provenance === "learning_aid" ? ` · ${t("English learning aid")}` : ""}
              </span>
              {entry.sourceHref && (
                <Button asChild variant="link">
                  <Link href={entry.sourceHref}>
                    <T>Original source</T>
                    <ChevronRight size={16} aria-hidden="true" />
                  </Link>
                </Button>
              )}
            </div>
            <SourceDetails
              source={entry.source}
              verification={entry.verification}
              id={entry.locator.itemId}
            />
          </Card>
        ),
      )}
    </div>
  );
}
function GrammarDetail({ entry }: { entry: LearningEntry }) {
  const t = useT();
  const study = useStudyMarks([entry.locator.itemId]);
  const { marks } = study;
  const examples = entry.record.examples;
  const exampleRows =
    Array.isArray(examples) && examples.every((example) => text(object(example).hanzi))
      ? examples.map(object)
      : null;
  const speakable = (value: string) => /\p{Script=Han}/u.test(value) && !/[.…]/u.test(value);
  return (
    <Card className={cn(expressGrammarDetailClass, "express-grammar-detail")}>
      {study.error && <Failure message={study.error} retry={study.retry} />}
      {marks[entry.locator.itemId]?.studied ? (
        <Badge variant="secondary" className={cn(studyState(), "study-state")} data-state="perfect">
          <T>Studied</T>
        </Badge>
      ) : null}
      <SourceContent
        context={text(entry.record.topic_zh) ?? t("Grammar point")}
        value={Object.fromEntries(
          Object.entries(entry.record).filter(
            ([key]) => !["id", "topic_zh", "topic_en", "examples"].includes(key),
          ),
        )}
        translations={entry.aids}
      />
      {!entry.english.text && <p className="meaning muted"><T>English explanation not supplied.</T></p>}
      {examples !== undefined && examples !== null && (
        <section className="express-grammar-examples">
          <h2><T>Source examples</T></h2>
          {exampleRows?.some((example) => speakable(String(example.hanzi))) && <PronunciationNotice />}
          {exampleRows ? (
            exampleRows.map((example, index) => (
              <div
                className={cn(expressGrammarExampleClass, "express-grammar-example")}
                key={text(example.id) ?? index}
              >
                <div className="flex items-start justify-between gap-3.5 express-utterance">
                  <p className="zh" lang="zh-Hans">
                    {text(example.hanzi)}
                  </p>
                  {speakable(String(example.hanzi)) && (
                    <SoundButton
                      id={`grammar-example:${entry.locator.itemId}:${index}`}
                      hanzi={String(example.hanzi)}
                    />
                  )}
                </div>
                <p className="pinyin">
                  <PinyinText>{text(example.pinyin) ?? t("Pinyin not supplied")}</PinyinText>
                </p>
                <p className="meaning">
                  {text(example.translation) ??
                    text(example.english) ??
                    entry.aids[String(example.hanzi)] ??
                    t("Meaning not supplied")}
                </p>
                <SourceContent
                  context={`${text(entry.record.topic_zh) ?? t("Grammar point")} · Example ${index + 1}`}
                  value={Object.fromEntries(
                    Object.entries(example).filter(
                      ([key]) => !["id", "hanzi", "pinyin", "translation", "english"].includes(key),
                    ),
                  )}
                  translations={entry.aids}
                />
              </div>
            ))
          ) : (
            <SourceContent
              context={text(entry.record.topic_zh) ?? t("Grammar point")}
              value={examples}
              field="examples"
              translations={entry.aids}
            />
          )}
        </section>
      )}
      <div className={expressEntryFooterClass}>
        <span className="small muted"><T params={{ number: entry.locator.lessonNumber }}>{"Chapter {number} · App-classified grammar"}</T></span>
        {entry.sourceHref && (
          <Button asChild variant="link">
            <Link href={entry.sourceHref}>
              <T>Original source</T>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      <StudyActions
        id={entry.locator.itemId}
        label={text(entry.record.topic_zh) ?? "grammar point"}
        mark={marks[entry.locator.itemId]}
        unavailable={study.isLoading || Boolean(study.error)}
        allowStudied
      />
      <SourceDetails source={entry.source} verification={entry.verification} id={entry.locator.itemId} />
    </Card>
  );
}

function isPrintedPinyin(value: string | undefined) {
  return value !== undefined && /[\u0300\u0301\u0304\u030c]/u.test(value.normalize("NFD"));
}
