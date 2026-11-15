"use client";
import { mergeWordSenses } from "@/lib/corpus/word-senses";
import { corpusUrl } from "@/lib/corpus/urls";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import {
  defaultSearchLimit,
  SEARCH_KINDS,
  searchLanguages,
  searchMatches,
  searchScopes,
  type IndexKind,
  type SearchLanguage,
  type SearchMatch,
  type SearchScope,
} from "@/lib/corpus/search-options";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { VocabularyList } from "@/components/source/VocabularyList";
import { SourceContent } from "@/components/source/SourceContent";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/layout/Icon";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { cachedSource } from "@/lib/storage/source-cache";
import { cn } from "cn";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { WordListCard } from "@/components/source/WordListCard";
import { LessonSectionShell } from "@/components/source/LessonSectionShell";
import { useLanguage, useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonSourceHref } from "@/lib/corpus/ids";

const fieldSearchScopeFieldClass =
  "mt-0 mb-4.5 mx-0 data-[orientation=vertical]:gap-[7px] flex-[0_1_auto] min-w-0 max-w-full md:m-0 max-md:flex-row max-md:flex-wrap max-md:items-center max-md:gap-x-2 max-md:gap-y-1 max-md:m-0";

const searchFiltersDialogClass =
  "data-[slot=dialog-content]:w-[min(500px,_calc(100vw_-_24px))] data-[slot=dialog-content]:max-w-[calc(100vw_-_24px)] data-[slot=dialog-content]:max-h-[calc(100dvh_-_32px)] data-[slot=dialog-content]:pt-6 data-[slot=dialog-content]:pb-5 data-[slot=dialog-content]:px-5 data-[slot=dialog-content]:gap-6";

const searchFiltersTriggerClass =
  "hidden! max-md:inline-flex! max-md:w-[44px]! max-md:min-w-[44px]! max-md:p-0!";

const searchGroupTitleClass =
  "flex items-baseline gap-2 mt-0 mb-3.5 mx-0 text-(length:--type-subheading) font-semibold";

/** Result groups, in the order an all-source search presents them. */
const groupLabels: Record<IndexKind, string> = { vocabulary: "Vocabulary", grammar: "Grammar", sentences: "Sentences" };
const RESULT_GROUPS = SEARCH_KINDS.map((kind) => ({ kind, label: groupLabels[kind] }));
const scopeLabels: Record<SearchScope, string> = { ...groupLabels, all: "All" };
const languageLabels: Record<SearchLanguage, string> = { hanzi: "Hanzi", pinyin: "Pinyin", english: "English", all: "All" };
const matchLabels: Record<SearchMatch, string> = { contains: "Contains", whole: "Whole word" };
const SCOPES = searchScopes.map((value) => ({ value, label: scopeLabels[value] }));
const LANGUAGES = searchLanguages.map((value) => ({ value, label: languageLabels[value] }));
const MATCHES = searchMatches.map((value) => ({ value, label: matchLabels[value] }));

type FilterKey = "kind" | "language" | "match";

/** The three filter groups; unchanged between the inline and dialog layouts. */
function SearchFilters({
  kind,
  language,
  match,
  onChoose,
}: {
  kind: SearchScope;
  language: SearchLanguage;
  match: "contains" | "whole";
  onChoose: (key: FilterKey, value: string) => void;
}) {
  const t = useT();
  return (
    <Tabs
      value={kind}
      onValueChange={(value) => onChoose("kind", value)}
      className="md:contents max-md:gap-1 search-scope"
    >
      <TabsContent value={kind} className="contents search-scope-dispatch">
        <FieldSet className={cn(fieldSearchScopeFieldClass, "field search-scope-field")}>
          <FieldLegend variant="label" className="mb-0">
            <T>Search in</T>
          </FieldLegend>
          <TabsList aria-label={t("Search in")} className="search-tabs-list">
            {SCOPES.map((scope) => (
              <TabsTrigger key={scope.value} value={scope.value}>
                <T>{scope.label}</T>
              </TabsTrigger>
            ))}
          </TabsList>
        </FieldSet>
        <Tabs
          value={language}
          onValueChange={(value) => onChoose("language", value)}
          className="md:contents max-md:gap-1 search-scope search-scope-language"
        >
          <TabsContent value={language} className="contents search-scope-dispatch">
            <FieldSet className={cn(fieldSearchScopeFieldClass, "field search-scope-field")}>
              <FieldLegend variant="label" className="mb-0">
                <T>Search language</T>
              </FieldLegend>
              <TabsList aria-label={t("Search language")} className="search-tabs-list">
                {LANGUAGES.map((item) => (
                  <TabsTrigger key={item.value} value={item.value}>
                    <T>{item.label}</T>
                  </TabsTrigger>
                ))}
              </TabsList>
            </FieldSet>
            <Tabs
              value={match}
              onValueChange={(value) => onChoose("match", value)}
              className="md:contents max-md:gap-1 search-scope search-scope-match"
            >
              <FieldSet className={cn(fieldSearchScopeFieldClass, "field search-scope-field")}>
                <FieldLegend variant="label" className="mb-0">
                  <T>Match</T>
                </FieldLegend>
                <TabsList aria-label={t("Match")} className="search-tabs-list">
                  {MATCHES.map((item) => (
                    <TabsTrigger key={item.value} value={item.value}>
                      <T>{item.label}</T>
                    </TabsTrigger>
                  ))}
                </TabsList>
              </FieldSet>
              <TabsContent value={match} className="contents search-scope-dispatch" />
            </Tabs>
          </TabsContent>
        </Tabs>
      </TabsContent>
    </Tabs>
  );
}

export function SearchPage() {
  const t = useT();
  const tStable = useStableT();
  const { language: uiLanguage } = useLanguage();
  const pathname = usePathname();
  const params = useSearchParams();
  // The submitted term, scope, language, and selected entry live in the URL, so
  // reload, Back/Forward, and the return from writing restore the same search.
  const submitted = params.has("q");
  const term = params.get("q") ?? "";
  const kind = SCOPES.find((scope) => scope.value === params.get("kind"))?.value ?? "all";
  const language = LANGUAGES.find((option) => option.value === params.get("language"))?.value ?? "all";
  const match = params.get("match") === "whole" ? "whole" : "contains";
  const selectedId = params.get("item");
  const currentRoute = params.toString() ? `${pathname}?${params}` : pathname;
  const [draft, setDraft] = useState(term);
  const [draftSource, setDraftSource] = useState(term);
  const [attempt, setAttempt] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const refreshRequest = useRef(false);
  // Each response is stored under the request that produced it. Loading and
  // visible results are derived from whether that key is the current request,
  // so a stale or aborted response never appears for a different search.
  const requestKey = submitted ? `${kind}|${language}|${match}|${term}|${attempt}` : "";
  const [settled, setSettled] = useState<{
    key: string;
    results: SourceObject[];
    revision: string;
    message: string;
    tone: "info" | "warning" | "error";
  } | null>(null);
  if (draftSource !== term) {
    setDraftSource(term);
    setDraft(term);
  }
  const current = settled?.key === requestKey ? settled : null;
  const busy = submitted && current === null;
  const results = current?.results ?? [];
  const revision = current?.revision ?? "";
  const message = current?.message ?? "";
  const tone = current?.tone ?? "info";
  useEffect(() => {
    if (!submitted) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ kind, language, match, q: term, limit: String(defaultSearchLimit) });
    async function load() {
      try {
        const refresh = refreshRequest.current;
        refreshRequest.current = false;
        const response = await cachedSource(corpusUrl.search(query), { refresh });
        if (!response.ok) throw new Error("Search is unavailable");
        const value = object(await response.json());
        if (controller.signal.aborted) return;
        const data = records(value.data);
        setSettled({
          key: requestKey,
          results: data,
          revision: text(value.corpus_revision) ?? "",
          message: data.length
            ? tStable("Up to 30 matching source records.")
            : tStable("No source matches. Try another spelling or term."),
          tone: "info",
        });
      } catch {
        if (controller.signal.aborted) return;
        setSettled({
          key: requestKey,
          results: [],
          revision: "",
          message: tStable("Search needs a connection. Reconnect and try again."),
          tone: "error",
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [submitted, requestKey, kind, language, match, term, tStable, uiLanguage]);
  // Restores list position once the matching results are ready. The key
  // includes the search, so a new search starts at its own results.
  useScrollMemory(submitted && !busy && (results.length > 0 || message !== ""));
  function navigate(next: URLSearchParams) {
    window.history.replaceState(null, "", `${pathname}?${next}`);
  }
  function chooseScope(key: FilterKey, value: string) {
    const next = new URLSearchParams(params);
    next.set(key, value);
    next.delete("item");
    navigate(next);
  }
  function selectEntry(id: string | null) {
    const next = new URLSearchParams(params);
    if (id) {
      next.set("item", id);
    } else {
      next.delete("item");
    }
    navigate(next);
  }
  /** Re-runs the current search, bypassing cached content. */
  function retry() {
    refreshRequest.current = true;
    setAttempt((count) => count + 1);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    // Read the field itself: text typed before hydration is in the DOM but
    // has not reached `draft` through a change event.
    const field = event.currentTarget.elements.namedItem("q");
    const query = field instanceof HTMLInputElement ? field.value : draft;
    if (query !== draft) setDraft(query);
    next.set("q", query);
    next.delete("item");
    if (submitted && query === term) retry();
    window.history.pushState(null, "", `${pathname}?${next}`);
  }
  const selectionUnavailable =
    Boolean(selectedId) &&
    !busy &&
    tone !== "error" &&
    (kind === "all" || kind === "vocabulary") &&
    !results.some(
      (entry) =>
        String(entry.id) === selectedId && (kind === "vocabulary" || text(entry.index_type) === "vocabulary"),
    );
  const sourceResult = (entry: SourceObject) => (
    <LessonSectionShell key={String(entry.id)}>
      <Card className="block p-0 gap-0 bg-transparent">
        <SourceContent
          context={`Lesson ${entry.lesson_number} · ${text(entry.topic_zh) ?? text(entry.hanzi) ?? String(entry.id)}`}
          value={Object.fromEntries(
            Object.entries(entry).filter(([key]) => !["lesson_id", "section_id", "index_type"].includes(key)),
          )}
        />
        <Button asChild variant="secondary">
          <Link prefetch={false} href={lessonSourceHref(Number(entry.lesson_number), String(entry.id))}>
            <T>Open source section</T>
          </Link>
        </Button>
      </Card>
    </LessonSectionShell>
  );
  const vocabularyResults = (entries: SourceObject[]) => (
    <WordListCard className="search-vocabulary-list">
      <VocabularyList
        layout="stacked"
        entries={mergeWordSenses(entries)}
        revision={revision}
        returnTo={currentRoute}
        selectedId={selectedId}
        onSelectedChange={selectEntry}
      />
    </WordListCard>
  );
  return (
    <>
      <div className="mb-7.5 page-intro">
        <Button asChild variant="link">
          <Link href="/express">
            <Icon name="back" />
            <T>Back to Express Learn</T>
          </Link>
        </Button>
        <h1><T>Explore the source</T></h1>
        <p><T>Find vocabulary, grammar, and sentences in your lessons.</T></p>
      </div>
      <div className="md:flex md:flex-wrap md:items-center md:gap-x-7 md:gap-y-4.5">
        <div className="contents max-md:hidden">
          <SearchFilters kind={kind} language={language} match={match} onChoose={chooseScope} />
        </div>
        <div className="md:flex-[1_1_100%]">
          <Dialog open={filtersOpen} onOpenChange={setFiltersOpen}>
            <form onSubmit={submit}>
              <Field label={t("Search term")} htmlFor="search-query">
                <div className="flex gap-2.5 search-form">
                  <Input
                    id="search-query"
                    name="q"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    maxLength={100}
                    placeholder={t("Enter a term")}
                  />
                  <Button disabled={busy} type="submit">
                    <Icon name="search" size={18} />
                    {busy ? t("Searching...") : t("Search")}
                  </Button>
                  <DialogTrigger asChild data-slot="button">
                    <Button
                      type="button"
                      variant="outline"
                      aria-label={t("Filters")}
                      className={searchFiltersTriggerClass}
                    >
                      <Icon name="filters" size={18} />
                    </Button>
                  </DialogTrigger>
                </div>
              </Field>
            </form>
            <DialogContent className={cn(searchFiltersDialogClass, "search-filters-dialog")}>
              <DialogHeader>
                <DialogTitle><T>Search filters</T></DialogTitle>
                <DialogDescription><T>Choose a section, language, and how closely to match.</T></DialogDescription>
              </DialogHeader>
              <SearchFilters kind={kind} language={language} match={match} onChoose={chooseScope} />
              <DialogFooter>
                <Button type="button" onClick={() => setFiltersOpen(false)}>
                  <T>Done</T>
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          {message ? (
            <Alert variant={tone}>
              {message}
              {tone === "error" ? (
                <Button variant="secondary" onClick={retry}>
                  <T>Try again</T>
                </Button>
              ) : null}
            </Alert>
          ) : null}
          {selectionUnavailable ? (
            <Alert variant="warning">
              <T>That vocabulary entry is not in these results. Search again or choose another entry.</T>
            </Alert>
          ) : null}
          {busy ? (
            <div role="status" aria-label={t("Searching the source")}>
              <Skeleton />
              <Skeleton />
            </div>
          ) : tone !== "error" && message && results.length === 0 ? (
            <StudyEmpty>
              <h2><T>No matching results</T></h2>
              <p><T>Try another term.</T></p>
            </StudyEmpty>
          ) : null}
          {kind === "all"
            ? RESULT_GROUPS.map(({ kind: group, label }) => {
                const entries = results.filter((entry) => text(entry.index_type) === group);
                if (!entries.length) return null;
                return (
                  <section className="search-group" key={group}>
                    <h2 className={cn(searchGroupTitleClass, "search-group-title")}>
                      {label}
                      <span className="small muted">{entries.length}</span>
                    </h2>
                    {group === "vocabulary" ? vocabularyResults(entries) : entries.map(sourceResult)}
                  </section>
                );
              })
            : kind === "vocabulary"
              ? vocabularyResults(results)
              : results.map(sourceResult)}
        </div>
      </div>
    </>
  );
}
