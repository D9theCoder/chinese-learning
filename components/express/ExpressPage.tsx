"use client";
import dynamic from "next/dynamic";
import { BookIcon, LanguagesIcon, ListIcon } from "@/components/icons";
import { HubTile } from "@/components/ui/hub-tile";
import { studyMark, vocabularyMark, grammarMark } from "@/components/ui/hub-glyphs.generated";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { readingClasses, useReadingPreferences } from "@/lib/storage/preferences";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressOverview } from "@/lib/express/types";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { ExpressLessons } from "./ExpressLessons";
import { ExpressLessonRunner } from "./ExpressLessonRunner";
import { ExpressLoading, Failure, PageHeading } from "./express-shared";
import { MaterialSurface } from "./MaterialSurface";
import { FloatingFunFact } from "./FloatingFunFact";
import { ExpressWorldGrammar } from "./world/ExpressWorldGrammar";
import { ExpressWorldWords } from "./world/ExpressWorldWords";
import { useResource } from "./use-resource";

export { ExpressLoading };

const expressHubMenuClass = "grid gap-3.5 mb-6.5 md:grid-cols-2";

const FlaggedMaterial = dynamic(() => import("./FlaggedMaterial"));

export function ExpressPage({
  path,
  expressVersion = "legacy",
}: {
  path: string[];
  expressVersion?: "world" | "legacy";
}) {
  if (path[0] === "flagged" && path.length === 1) return <FlaggedMaterial />;
  if (path[0] === "words" && path.length === 1) return <ExpressWorldWordsPage />;
  if (path[0] === "grammar" && path.length === 1) return <ExpressWorldGrammarPage />;
  return <ExpressCatalogPage path={path} expressVersion={expressVersion} />;
}

function ExpressWorldWordsPage() {
  const preferences = useReadingPreferences();
  return (
    <div className={cn("express-page", readingClasses(preferences))}>
      <PronunciationProvider>
        <ExpressWorldWords />
      </PronunciationProvider>
    </div>
  );
}

function ExpressWorldGrammarPage() {
  const preferences = useReadingPreferences();
  return (
    <div className={cn("express-page", readingClasses(preferences))}>
      <PronunciationProvider>
        <ExpressWorldGrammar />
      </PronunciationProvider>
    </div>
  );
}

function ExpressCatalogPage({
  path,
  expressVersion,
}: {
  path: string[];
  expressVersion: "world" | "legacy";
}) {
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
        <ExpressSurface path={path} overview={overview.value.data} expressVersion={expressVersion} />
      )}
    </div>
  );
}

function ExpressSurface({
  path,
  overview,
  expressVersion,
}: {
  path: string[];
  overview: ExpressOverview;
  expressVersion: "world" | "legacy";
}) {
  const t = useT();
  if (!path.length) {
    const chapterCount = overview.books.reduce((sum, book) => sum + book.chapters.length, 0);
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
            className="md:col-span-2"
            title={t("Grammar")}
            icon={<LanguagesIcon aria-hidden="true" />}
            glyph={grammarMark}
            description={t("Understand how words fit together.")}
            detail={t("{count} points · Word, phrase & sentence", { count: overview.coverage.grammar - overview.coverage.unclassified })}
          />
        </div>
        <FloatingFunFact />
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
          <PageHeading
            title={t("By lesson")}
            back={
              expressVersion === "world"
                ? { href: "/express", label: t("Express Learn") }
                : { href: "/express/lessons", label: t("By lesson") }
            }
          />
          <Failure message={t("That lesson could not be found.")} />
        </>
      );
    }
    return (
      <PronunciationProvider>
        <ExpressLessonRunner lessonNumber={lessonNumber} expressVersion={expressVersion} />
      </PronunciationProvider>
    );
  }
  return (
    <PronunciationProvider>
      <MaterialSurface path={path} overview={overview} />
    </PronunciationProvider>
  );
}
