"use client";

import { useMemo } from "react";
import Link from "next/link";
import { ChevronRightIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { Progress } from "@/components/ui/progress";
import { Seal } from "@/components/ui/seal";
import { StudyAlert } from "@/components/ui/study-alert";
import { T } from "@/components/ui/T";
import { expressUrl } from "@/lib/express/routes";
import type { GrammarIndexResponse } from "@/lib/express/types";
import { useT } from "@/lib/i18n/LanguageProvider";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { ExpressLoading, ExpressMenu, Failure, PageHeading, expressMenuCopyClass } from "./express-shared";
import { useResource } from "./use-resource";

const grammarRowLinkClass =
  "flex min-h-20 items-center justify-between gap-4 py-4.5 px-(--express-menu-inset) no-underline border-b border-b-vocabulary-border transition-colors duration-(--motion-feedback) ease-(--motion-ease-out) last:border-b-0 hover:bg-vocabulary-hover focus-visible:outline-offset-[-5px] active:[transform:scale(0.98)] max-xs:gap-2.5";

/** Grouped pattern index (Word / Phrase / Sentence grammar) with HanziCells and studied seals. */
export function GrammarIndex() {
  const t = useT();
  const resource = useResource<GrammarIndexResponse>(expressUrl({ kind: "grammarIndex" }));
  const value = resource.value?.data;
  useScrollMemory(Boolean(value));

  const allPointIds = useMemo(
    () => (value ? value.groups.flatMap((group) => group.points.map((point) => point.pointId)) : []),
    [value],
  );
  const study = useStudyMarks(allPointIds);

  return (
    <>
      <PageHeading
        title={t("Grammar")}
        description={t("Find the pattern behind the sentence.")}
        back={{ href: "/express", label: t("Express Learn") }}
      />
      {study.error ? <StudyAlert variant="error">{study.error}</StudyAlert> : null}
      {resource.error ? (
        <Failure message={resource.error} retry={resource.retry} />
      ) : !value ? (
        <ExpressLoading />
      ) : (
        <div className="grid gap-6">
          {value.groups.map((group) => {
            const studiedCount = group.points.filter((point) => study.marks[point.pointId]?.studied).length;
            const totalCount = group.points.length;

            return (
              <section key={group.id} className="grid gap-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="m-0 text-(length:--type-title)">{t(group.title)}</h2>
                    <p className="m-0 mt-0.5 small muted tabular-nums">
                      <T params={{ done: studiedCount, total: totalCount }}>
                        {"{done} of {total} studied"}
                      </T>
                    </p>
                  </div>
                  <Button asChild variant="link" size="sm">
                    <Link href={`/express/grammar/${group.id}?book=${encodeURIComponent(value.bookId)}`}>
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

                <ExpressMenu className="mb-0">
                  {group.points.map((point) => {
                    const isStudied = Boolean(study.marks[point.pointId]?.studied);
                    return (
                      <Link
                        key={point.pointId}
                        href={`/express/grammar/${point.category}/${point.pointId}?book=${encodeURIComponent(point.bookId)}`}
                        className={grammarRowLinkClass}
                      >
                        <span className={expressMenuCopyClass}>
                          <span className="flex flex-wrap items-center gap-2.5">
                            <span className="text-(length:--type-section) font-[450] text-primary">
                              <HanziCells text={point.pattern} />
                            </span>
                            {isStudied ? (
                              <span className="inline-flex items-center gap-1.5 text-(length:--type-label) font-semibold text-success-text">
                                <Seal data-size="sm" />
                                <span><T>Studied</T></span>
                              </span>
                            ) : null}
                          </span>
                          <span className="block express-menu-description mt-1">
                            {point.gloss ? (
                              <span className="meaning">{point.gloss}</span>
                            ) : (
                              <span className="meaning muted"><T>English explanation not supplied.</T></span>
                            )}
                          </span>
                          <span className="flex flex-wrap items-center gap-2 text-muted-foreground text-(length:--type-label) mt-1">
                            <span>
                              <T params={{ number: point.lessonNumber }}>{"Lesson {number}"}</T>
                            </span>
                            {point.glossProvenance === "learning_aid" ? (
                              <Badge variant="secondary"><T>English learning aid</T></Badge>
                            ) : null}
                          </span>
                        </span>
                        <ChevronRightIcon size={20} className="shrink-0 text-primary" aria-hidden="true" />
                      </Link>
                    );
                  })}
                </ExpressMenu>
              </section>
            );
          })}
          {value.unclassified > 0 ? (
            <p className="small muted">
              <T params={{ count: value.unclassified }}>
                {"{count} further points await classification and remain in the source reader."}
              </T>
            </p>
          ) : null}
        </div>
      )}
    </>
  );
}
