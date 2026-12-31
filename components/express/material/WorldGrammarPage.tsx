"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { PronunciationNotice } from "@/components/pronunciation/Pronunciation";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { GrammarCategory, WorldGrammarResponse } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { GrammarPointCard } from "./GrammarPointCard";
import { PaperFind } from "./PaperFind";
import { PageHeading } from "./material-shared";
import { useResource } from "../use-resource";

export function ExpressWorldGrammar() {
  const t = useT();
  const resource = useResource<WorldGrammarResponse>(expressUrl({ kind: "worldGrammar" }));
  const data = resource.value?.data;
  useScrollMemory(Boolean(data));

  const allPointIds = useMemo(
    () => (data ? data.groups.flatMap((group) => group.points.map((point) => point.pointId)) : []),
    [data],
  );
  const study = useStudyMarks(allPointIds);
  const [selectedCategory, setSelectedCategory] = useState<GrammarCategory | "all">("all");
  const [query, setQuery] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleToggleStudied(pointId: string) {
    setSavingId(pointId);
    setSaveError(null);
    try {
      await toggleStudyMark(pointId, "studied");
    } catch {
      setSaveError(t("Could not save progress. Check that this browser can save site data, then retry."));
    } finally {
      setSavingId(null);
    }
  }

  if (resource.error) {
    return (
      <>
        <PageHeading title={t("Grammar")} back={{ href: "/express", label: t("Express Learn") }} compact />
        <StudyAlert variant="error">
          <p><T>{resource.error}</T></p>
          <Button variant="secondary" onClick={resource.retry}>
            <T>Retry</T>
          </Button>
        </StudyAlert>
      </>
    );
  }

  if (!data) {
    return (
      <div className="grid gap-4" role="status" aria-label={t("Loading grammar guide")}>
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-44 w-full" />
      </div>
    );
  }

  const trimmedQuery = query.trim().toLocaleLowerCase();
  const totalPoints = data.groups.reduce((sum, group) => sum + group.points.length, 0);
  const visibleGroups = data.groups
    .filter((group) => selectedCategory === "all" || group.id === selectedCategory)
    .map((group) => {
      const points = trimmedQuery
        ? group.points.filter(
            (point) =>
              point.pattern.toLocaleLowerCase().includes(trimmedQuery) ||
              (point.gloss?.toLocaleLowerCase().includes(trimmedQuery) ?? false) ||
              point.rationale.toLocaleLowerCase().includes(trimmedQuery),
          )
        : group.points;
      return { ...group, points };
    })
    .filter((group) => (trimmedQuery ? group.points.length > 0 : true));
  const shownPoints = visibleGroups.reduce((sum, group) => sum + group.points.length, 0);
  const filtering = selectedCategory !== "all" || Boolean(trimmedQuery);

  return (
    <>
      <PageHeading
        title={t("Grammar")}
        back={{ href: worldHref({ kind: "planet", planetId: data.planetId }), label: data.planetTitle }}
        compact
      />

      <PaperFind
        label={t("Filter grammar patterns")}
        placeholder={t("Search pattern or English meaning…")}
        value={query}
        onChange={setQuery}
        active={selectedCategory !== "all"}
        filters={
          <div className="grid gap-2">
            <p className="m-0 text-(length:--type-label) font-semibold" id="grammar-category-label">
              <T>Category</T>
            </p>
            <Tabs value={selectedCategory} onValueChange={(value) => setSelectedCategory(value as GrammarCategory | "all")}>
              <TabsList aria-labelledby="grammar-category-label" className="paper-find-options">
                <TabsTrigger value="all">
                  <T params={{ count: totalPoints }}>{"All ({count})"}</T>
                </TabsTrigger>
                {data.groups.map((group) => (
                  <TabsTrigger key={group.id} value={group.id}>
                    {`${t(group.title)} (${group.points.length})`}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        }
      />

      {study.error ? <StudyAlert variant="error">{t(study.error)}</StudyAlert> : null}
      {saveError ? <StudyAlert variant="error">{saveError}</StudyAlert> : null}

      <p className="m-0 mt-1 mb-2 text-(length:--type-label) text-muted-foreground tabular-nums" role="status">
        {filtering ? (
          <T params={{ shown: shownPoints, total: totalPoints }}>{"Showing {shown} of {total} grammar points"}</T>
        ) : (
          <T params={{ count: totalPoints }}>{"{count} grammar points"}</T>
        )}
      </p>

      {visibleGroups.length === 0 ? (
        <StudyEmpty>
          <h2 className="m-0 text-(length:--type-section)"><T>No matching grammar points</T></h2>
          <p className="m-0 text-muted-foreground"><T>Try another search term or show all grammar categories.</T></p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setQuery("");
              setSelectedCategory("all");
            }}
          >
            <T>Show all grammar</T>
          </Button>
        </StudyEmpty>
      ) : (
        <div className="grid gap-8">
          {visibleGroups.map((group) => {
            const studiedCount = group.points.filter((point) => study.marks[point.pointId]?.studied).length;
            const totalCount = group.points.length;
            return (
              <section key={group.id} id={`world-grammar-${group.id}`} className="grid gap-2" aria-labelledby={`grammar-heading-${group.id}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <div>
                    <h2 id={`grammar-heading-${group.id}`} className="m-0 text-(length:--type-title)">{t(group.title)}</h2>
                    <p className="m-0 mt-0.5 text-(length:--type-label) text-muted-foreground tabular-nums">
                      <T params={{ done: studiedCount, total: totalCount }}>
                        {"{done} of {total} studied"}
                      </T>
                    </p>
                  </div>
                  <Button asChild variant="link" className="h-auto min-h-11 p-0!">
                    <Link href={`/express/grammar/${group.id}?book=${encodeURIComponent(data.bookId)}`}>
                      <T>Filter & browse</T>
                      <ChevronRightIcon size={16} aria-hidden="true" />
                    </Link>
                  </Button>
                </div>

                {totalCount > 0 ? (
                  <Progress
                    cells={totalCount <= 20}
                    value={studiedCount}
                    max={totalCount}
                    complete={studiedCount >= totalCount}
                    aria-label={t("{title}: {done} of {total} studied", {
                      title: t(group.title),
                      done: studiedCount,
                      total: totalCount,
                    })}
                  />
                ) : null}

                <div className="divide-y divide-vocabulary-border">
                  {group.points.map((point) => (
                    <GrammarPointCard
                      key={point.pointId}
                      point={point}
                      studied={Boolean(study.marks[point.pointId]?.studied)}
                      studyBusy={savingId === point.pointId || study.isLoading || Boolean(study.error)}
                      onToggleStudied={(id) => void handleToggleStudied(id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}

          {data.unclassified > 0 ? (
            <p className="m-0 text-(length:--type-label) text-muted-foreground">
              <T params={{ count: data.unclassified }}>
                {"{count} more grammar points are not listed here yet. Find them in the textbook lessons."}
              </T>
            </p>
          ) : null}
        </div>
      )}

      <PronunciationNotice />
    </>
  );
}
