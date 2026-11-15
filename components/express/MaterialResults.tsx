"use client";
import { ArrowRightIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { HanziCells } from "@/components/ui/hanzi-cells";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Skeleton } from "@/components/ui/skeleton";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { T } from "@/components/ui/T";
import { StudyActions } from "@/components/progress/StudyProgress";
import { useT } from "@/lib/i18n/LanguageProvider";
import { text } from "@/lib/corpus/content";
import type { ReactNode } from "react";
import { ExpressMenu, MenuRow } from "./express-shared";
import { TopicEntries } from "./TopicEntries";
import { WordGroups } from "./WordGroups";
import { isPrintedPinyin } from "./GrammarDetail";
import type { ExpressMaterial } from "./use-express-material";

/** Count, empty states, grouped word/grammar/topic rows and paging for a loaded material page. */
export function MaterialResults({ material, practice }: { material: ExpressMaterial; practice: ReactNode }) {
  const t = useT();
  const {
    branch,
    category,
    search,
    current,
    currentRoute,
    displayed,
    flaggedOnly,
    setFlaggedOnly,
    setQuery,
    setCursor,
    resource,
    study,
    practiceActive,
    updateFilter,
  } = material;
  if (!current) return null;
  const query = search.get("q");
  const counts = {
    total: current.available,
    unit:
      branch === "words"
        ? current.available === 1
          ? t("word")
          : t("words")
        : branch === "grammar"
          ? current.available === 1
            ? t("point")
            : t("points")
          : current.available === 1
            ? t("entry")
            : t("entries"),
  };
  return (
    <>
      {practiceActive ? practice : null}
      {!practiceActive ? (
        <>
          <p className="small muted mt-2 mb-1.5 mx-0 tabular-nums" role="status">
            {flaggedOnly
              ? study.isLoading
                ? t("Reading saved flags…")
                : study.error
                  ? t("Flag status unavailable")
                  : query
                    ? t("{flagged} flagged · {loaded} loaded of {total} {unit} matching “{query}”", { ...counts, flagged: displayed.length, loaded: current.entries.length, query })
                    : t("{flagged} flagged · {loaded} loaded of {total} {unit}", { ...counts, flagged: displayed.length, loaded: current.entries.length })
              : query
                ? t("{shown} of {total} {unit} matching “{query}”", { ...counts, shown: current.entries.length, query })
                : t("{shown} of {total} {unit}", { ...counts, shown: current.entries.length })}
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
              {displayed.map((entry) => {
                const pattern = text(entry.record.topic_zh) ?? t("Grammar point");
                return (
                  <div
                    className="pb-3 border-b border-b-border last:border-b-0 express-grammar-row"
                    key={entry.locator.itemId}
                  >
                    <MenuRow
                      href={`/express/grammar/${category}/${entry.locator.itemId}?${search}`}
                      title={pattern}
                      titleNode={
                        text(entry.record.topic_zh) ? (
                          <span className="text-(length:--type-section) font-[450]">
                            <HanziCells text={pattern} />
                          </span>
                        ) : undefined
                      }
                      description={
                        <span
                          className={isPrintedPinyin(text(entry.record.topic_en)) ? "pinyin" : "meaning"}
                        >
                          <PinyinText>{text(entry.record.topic_en)}</PinyinText>
                        </span>
                      }
                      detail={t("Chapter {number}", { number: entry.locator.lessonNumber })}
                    />
                    <StudyActions
                      id={entry.locator.itemId}
                      label={text(entry.record.topic_zh) ?? "grammar point"}
                      mark={study.marks[entry.locator.itemId]}
                      unavailable={study.isLoading || Boolean(study.error)}
                      allowStudied
                    />
                  </div>
                );
              })}
            </ExpressMenu>
          ) : (
            <TopicEntries
              entries={displayed}
              revision={current.revision}
              returnTo={currentRoute}
              backToTopicsHref={
                currentRoute.startsWith("/express/topics/")
                  ? `/express/topics/${currentRoute.split("/")[3] ?? ""}`
                  : undefined
              }
            />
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
              <ArrowRightIcon size={18} aria-hidden="true" />
            </Button>
          )}
        </>
      ) : null}
    </>
  );
}
