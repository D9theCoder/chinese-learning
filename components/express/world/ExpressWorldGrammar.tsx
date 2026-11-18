"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronRightIcon,
  RestartIcon,
} from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ChoiceTile } from "@/components/ui/choice-tile";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Progress } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudyAlert } from "@/components/ui/study-alert";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { PronunciationNotice, SoundButton } from "@/components/pronunciation/Pronunciation";
import { buildSentenceChallenge, extractGrammarExamples } from "@/lib/express/grammar-examples";
import { expressUrl, worldHref } from "@/lib/express/routes";
import type { GrammarCategory, WorldGrammarPoint, WorldGrammarResponse } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { toggleStudyMark, useStudyMarks } from "@/lib/progress/study-marks";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { PaperFind } from "../PaperFind";
import { PageHeading } from "../express-shared";
import { useResource } from "../use-resource";

const speakable = (value: string) => /\p{Script=Han}/u.test(value) && !/[.…]/u.test(value);

function GrammarPointCard({
  point,
  studied,
  studyBusy,
  onToggleStudied,
}: {
  point: WorldGrammarPoint;
  studied: boolean;
  studyBusy: boolean;
  onToggleStudied: (id: string) => void;
}) {
  const t = useT();
  const examples = useMemo(
    () => extractGrammarExamples(point.entry.record, point.entry.aids),
    [point.entry.record, point.entry.aids],
  );
  const previewExamples = examples.slice(0, 2);
  const challenge = useMemo(
    () => buildSentenceChallenge(examples, point.pointId),
    [examples, point.pointId],
  );

  const [chosenIndices, setChosenIndices] = useState<number[]>([]);
  const [checkedOutcome, setCheckedOutcome] = useState<"correct" | "incorrect" | null>(null);
  const [revealedCheck, setRevealedCheck] = useState(false);

  function toggleTile(idx: number) {
    setCheckedOutcome(null);
    setChosenIndices((prev) => (prev.includes(idx) ? prev.filter((item) => item !== idx) : [...prev, idx]));
  }

  function checkSentence() {
    if (!challenge) return;
    const built = chosenIndices.map((idx) => challenge.bankTokens[idx]).join("");
    const expected = challenge.answerTokens.join("");
    setCheckedOutcome(built === expected ? "correct" : "incorrect");
  }

  function resetSentence() {
    setChosenIndices([]);
    setCheckedOutcome(null);
  }

  const builtSentence = challenge ? chosenIndices.map((idx) => challenge.bankTokens[idx]).join("") : "";
  const detailHref = `/express/grammar/${point.category}/${point.pointId}?book=${encodeURIComponent(point.bookId)}`;
  const regionHref =
    point.regionOrder !== null
      ? worldHref({ kind: "region", planetId: point.planetId, order: point.regionOrder })
      : null;

  return (
    <article className="grid gap-3 py-5" data-studied={studied}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 grid gap-1">
          <div className="text-(length:--type-section)">
            <HanziCells text={point.pattern} />
          </div>
          {point.gloss ? (
            <p className="m-0 font-medium">{point.gloss}</p>
          ) : (
            <p className="m-0 text-muted-foreground"><T>English explanation not supplied.</T></p>
          )}
          <p className="m-0 text-(length:--type-label) text-muted-foreground">
            <T params={{ number: point.lessonNumber }}>{"Chapter {number}"}</T>
            {point.glossProvenance === "learning_aid" ? ` · ${t("English learning aid")}` : ""}
          </p>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="shrink-0"
          aria-pressed={studied}
          disabled={studyBusy}
          aria-label={studied ? t("Mark {pattern} unstudied", { pattern: point.pattern }) : t("Mark {pattern} studied", { pattern: point.pattern })}
          onClick={() => onToggleStudied(point.pointId)}
        >
          {studied ? <Seal data-size="sm" /> : <CheckIcon size={16} aria-hidden="true" />}
          <span>{studied ? t("Studied") : t("Mark studied")}</span>
        </Button>
      </div>

      {point.rationale ? (
        <p className="m-0 text-(length:--type-label) text-muted-foreground">{point.rationale}</p>
      ) : null}

      {previewExamples.length > 0 ? (
        <div className="grid gap-2.5">
          {previewExamples.map((ex, idx) => (
            <div key={ex.id} className="flex items-start justify-between gap-2.5">
              <div className="min-w-0 grid gap-0.5">
                {ex.context ? <p className="m-0 text-(length:--type-micro) text-muted-foreground">{ex.context}</p> : null}
                <p className="m-0 zh text-(length:--type-section)" lang="zh-Hans">
                  {ex.hanzi}
                </p>
                {ex.pinyin ? (
                  <p className="m-0 pinyin text-(length:--type-label)">
                    <PinyinText>{ex.pinyin}</PinyinText>
                  </p>
                ) : null}
                {ex.translation ? (
                  <p className="m-0 text-(length:--type-label) text-muted-foreground">
                    {ex.translation}
                    {ex.isAid ? ` · ${t("English learning aid")}` : ""}
                  </p>
                ) : null}
              </div>
              {speakable(ex.hanzi) ? (
                <SoundButton id={`world-grammar:${point.pointId}:${idx}`} hanzi={ex.hanzi} />
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="m-0 text-(length:--type-label) font-semibold">
            <T>Try it</T>
          </p>
          {challenge?.translation ? (
            <span className="text-(length:--type-label) text-muted-foreground">{challenge.translation}</span>
          ) : null}
        </div>

        {challenge ? (
          <>
            <p className="m-0 zh min-h-7 text-(length:--type-section)" lang="zh-Hans" aria-live="polite">
              {builtSentence || <span className="text-(length:--type-label) text-muted-foreground"><T>Tap the word tiles in order</T></span>}
            </p>
            <div
              className="flex flex-wrap gap-2"
              role="group"
              aria-label={t("Word bank for {pattern}", { pattern: point.pattern })}
            >
              {challenge.bankTokens.map((token, idx) => {
                const selected = chosenIndices.includes(idx);
                return (
                  <ChoiceTile
                    key={`${point.pointId}-tok-${idx}`}
                    variant="tile"
                    state={selected ? "selected" : "default"}
                    aria-pressed={selected}
                    onClick={() => toggleTile(idx)}
                  >
                    <span className="zh" lang="zh-Hans">{token}</span>
                  </ChoiceTile>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={chosenIndices.length === 0}
                onClick={checkSentence}
              >
                <T>Check sentence</T>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={chosenIndices.length === 0 && checkedOutcome === null}
                onClick={resetSentence}
              >
                <RestartIcon size={15} aria-hidden="true" />
                <T>Reset</T>
              </Button>
            </div>
            {checkedOutcome ? (
              <p
                className="m-0 flex items-center gap-2 text-(length:--type-label) font-semibold"
                role="status"
              >
                {checkedOutcome === "correct" ? (
                  <>
                    <Seal data-size="sm" />
                    <span><T>Correct</T></span>
                  </>
                ) : (
                  <span>
                    <T params={{ answer: challenge.answerTokens.join("") }}>{"Not quite · target: {answer}"}</T>
                  </span>
                )}
              </p>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            {revealedCheck ? (
              <p className="m-0 text-(length:--type-label)" role="status">
                {previewExamples[0]?.hanzi ? (
                  <>
                    <span className="zh mr-2" lang="zh-Hans">{previewExamples[0].hanzi}</span>
                    {previewExamples[0].translation ? (
                      <span className="text-muted-foreground">{previewExamples[0].translation}</span>
                    ) : null}
                  </>
                ) : (
                  <span className="text-muted-foreground">{point.gloss ?? point.pattern}</span>
                )}
              </p>
            ) : (
              <span className="text-(length:--type-label) text-muted-foreground">
                <T>Recall the meaning and check this pattern.</T>
              </span>
            )}
            <Button type="button" size="sm" variant="secondary" onClick={() => setRevealedCheck((prev) => !prev)}>
              {revealedCheck ? <T>Hide answer</T> : <T>Show answer</T>}
            </Button>
          </div>
        )}
      </div>

      <p className="m-0 flex flex-wrap gap-x-4 text-(length:--type-label)">
        {regionHref ? (
          <Button asChild variant="link" className="h-auto min-h-11 p-0!">
            <Link href={regionHref}>{point.regionTitle ?? t("Open region")}</Link>
          </Button>
        ) : null}
        <Button asChild variant="link" className="h-auto min-h-11 p-0!">
          <Link href={detailHref}>
            <T>Worked detail</T>
            <ChevronRightIcon size={16} aria-hidden="true" />
          </Link>
        </Button>
      </p>
    </article>
  );
}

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
      setSaveError(t("Could not save progress. Check browser storage and retry."));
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
                {"{count} further points await classification and remain in the source reader."}
              </T>
            </p>
          ) : null}
        </div>
      )}

      <PronunciationNotice />
    </>
  );
}
