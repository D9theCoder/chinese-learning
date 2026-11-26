"use client";
import dynamic from "next/dynamic";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { readingClasses, useReadingPreferences } from "@/lib/storage/preferences";
import { expressUrl } from "@/lib/express/routes";
import type { ExpressOverview } from "@/lib/express/types";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useT } from "@/lib/i18n/LanguageProvider";
import { cn } from "cn";
import { ExpressLoading, Failure, PageHeading } from "./material/material-shared";
import { MaterialSurface } from "./material/MaterialSurface";
import { ExpressWorldGrammar } from "./material/WorldGrammarPage";
import { ExpressWorldWords } from "./material/WorldWordsPage";
import { useResource } from "./use-resource";

export { ExpressLoading };

const FlaggedMaterial = dynamic(() => import("./material/FlaggedMaterial"));

export function ExpressPage({ path }: { path: string[] }) {
  if (path[0] === "flagged" && path.length === 1) return <FlaggedMaterial />;
  if (path[0] === "words" && path.length === 1) return <ExpressWorldWordsPage />;
  if (path[0] === "grammar" && path.length === 1) return <ExpressWorldGrammarPage />;
  return <ExpressCatalogPage path={path} />;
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
        <PronunciationProvider>
          <MaterialSurface path={path} overview={overview.value.data} />
        </PronunciationProvider>
      )}
    </div>
  );
}
