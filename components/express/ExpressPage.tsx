"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { BookIcon, BookmarkIcon, LanguagesIcon, ListIcon, MessagesIcon, SearchIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { HubTile } from "@/components/ui/hub-tile";
import { studyMark, vocabularyMark, grammarMark, topicsMark } from "@/components/ui/hub-glyphs.generated";
import { LabeledField } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { readingClasses, useReadingPreferences } from "@/lib/storage/preferences";
import { text } from "@/lib/corpus/content";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressOverview } from "@/lib/express/types";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { CourseTopics, UpcomingCourseRow } from "./CourseTopics";
import { ExpressLessons } from "./ExpressLessons";
import { ExpressLessonRunner } from "./ExpressLessonRunner";
import { ExpressLoading, ExpressMenu, Failure, MenuRow, PageHeading, expressControlsClass } from "./express-shared";
import { GrammarIndex } from "./GrammarIndex";
import { MaterialSurface } from "./MaterialSurface";
import { DailyFunFactBubble } from "./StudyAidBubbles";
import { useResource } from "./use-resource";

export { ExpressLoading };

const expressHubMenuClass = "grid gap-3.5 mb-6.5 md:grid-cols-2";

const FlaggedMaterial = dynamic(() => import("./FlaggedMaterial"));

export function ExpressPage({ path }: { path: string[] }) {
  if (path[0] === "flagged" && path.length === 1) return <FlaggedMaterial />;
  return <ExpressCatalogPage path={path} />;
}

function ExpressCatalogPage({ path }: { path: string[] }) {
  const t = useT();
  const overview = useResource<ExpressOverview>(expressUrl({ kind: "overview" }));
  useScrollMemory(Boolean(overview.value && path.length <= 1));
  const preferences = useReadingPreferences();
  return (
    <div className={cn("express-page", readingClasses(preferences))}>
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
    const chapterCount = overview.books.reduce((sum, book) => sum + book.chapters.length, 0);
    const hskHref =
      publishedCourses.length === 1 ? `/express/topics/${publishedCourses[0].id}` : "/express/topics";
    const hskDescription =
      publishedCourses.length === 1
        ? t("Everyday Chinese, curated from your textbook. Start with HSK {level}.", { level: publishedCourses[0].level })
        : t("Useful Chinese for everyday situations.");
    return (
      <>
        <PageHeading title={t("Express Learn")} description={t("A few words. A useful pattern. Something to say.")} />
        <div className={cn(expressHubMenuClass, "express-hub-menu")}>
          <HubTile
            featured
            href="/express/lessons"
            title={t("By lesson")}
            icon={<BookIcon aria-hidden="true" />}
            glyph={studyMark}
            description={t("Step through each lesson, section by section.")}
            detail={t("{count} lessons · Guided steps & exercises", { count: chapterCount })}
          />
          <HubTile
            href="/express/words"
            title={t("Word list")}
            icon={<ListIcon aria-hidden="true" />}
            glyph={vocabularyMark}
            description={t("Find a word, chapter by chapter.")}
            detail={t("{words} words · {chapters} chapters", { words: overview.coverage.words, chapters: chapterCount })}
          />
          <HubTile
            href="/express/grammar"
            title={t("Grammar")}
            icon={<LanguagesIcon aria-hidden="true" />}
            glyph={grammarMark}
            description={t("Understand how words fit together.")}
            detail={t("{count} points · Word, phrase & sentence", { count: overview.coverage.grammar - overview.coverage.unclassified })}
          />
          <HubTile
            href={hskHref}
            title={t("Specialized HSK topics")}
            icon={<MessagesIcon aria-hidden="true" />}
            glyph={topicsMark}
            description={hskDescription}
            detail={
              publishedCourses.length === 1
                ? t("App-curated collections · HSK {level}", { level: publishedCourses[0].level })
                : t("App-curated collections")
            }
          />
        </div>
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <DailyFunFactBubble />
        </div>
        <Button asChild variant="link">
          <Link href="/vocabulary">
            <SearchIcon size={18} aria-hidden="true" />
            <T>Search source</T>
          </Link>
        </Button>
        <Button asChild variant="link">
          <Link href="/express/flagged">
            <BookmarkIcon size={18} aria-hidden="true" />
            <T>Flagged material</T>
          </Link>
        </Button>
      </>
    );
  }
  if (path[0] === "lessons" && path.length === 1) {
    return (
      <PronunciationProvider>
        <ExpressLessons />
      </PronunciationProvider>
    );
  }
  if (path[0] === "lessons" && path.length === 2) {
    const lessonNumber = Number(path[1]);
    if (!Number.isInteger(lessonNumber) || lessonNumber <= 0) {
      return (
        <>
          <PageHeading title={t("By lesson")} back={{ href: "/express/lessons", label: t("By lesson") }} />
          <Failure message={t("That lesson could not be found.")} />
        </>
      );
    }
    return (
      <PronunciationProvider>
        <ExpressLessonRunner lessonNumber={lessonNumber} />
      </PronunciationProvider>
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
              {book.chapters.map((chapter) => {
                const zhTitle = text(chapter.title.zh);
                const pyTitle = text(chapter.title.pinyin);
                return (
                  <MenuRow
                    key={chapter.lessonId}
                    href={`/express/words/${book.id}/${chapter.lessonNumber}`}
                    title={t("Chapter {number}", { number: chapter.lessonNumber })}
                    description={
                      <>
                        {zhTitle ? (
                          <span className="block text-(length:--type-section) mt-1">
                            <HanziCells text={zhTitle} />
                          </span>
                        ) : null}
                        {pyTitle ? (
                          <span className="pinyin mr-2">
                            <PinyinText>{pyTitle}</PinyinText>
                          </span>
                        ) : null}
                        <span className="meaning">{text(chapter.title.en)}</span>
                      </>
                    }
                    detail={
                      chapter.wordCount === 1
                        ? t("{count} word", { count: chapter.wordCount })
                        : t("{count} words", { count: chapter.wordCount })
                    }
                  />
                );
              })}
            </ExpressMenu>
          </section>
        ))}
      </>
    );
  if (path[0] === "grammar" && path.length === 1) {
    return (
      <PronunciationProvider>
        <GrammarIndex />
      </PronunciationProvider>
    );
  }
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
                title={t("HSK {level}", { level: course.level })}
                description={t("Everyday Chinese, curated from your textbook.")}
                detail={t("{collections} collections · {entries} source entries", { collections: course.topicCount, entries: course.entryCount })}
              />
            ) : (
              <UpcomingCourseRow key={course.id} level={course.level} />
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
