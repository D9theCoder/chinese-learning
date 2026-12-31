"use client";
import { mergeWordSenses } from "@/lib/corpus/word-senses";
import { corpusUrl } from "@/lib/corpus/urls";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type SubmitEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import {
  maxSearchLimit,
  SEARCH_KINDS,
  searchLanguages,
  type IndexKind,
  type SearchLanguage,
  type SearchScope,
} from "@/lib/corpus/search-options";
import { detectSearchLanguage, searchableAsYouType, typingPause } from "@/lib/corpus/search-language";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { VocabularyList } from "@/components/source/VocabularyList";
import { Button } from "@/components/ui/button";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Icon } from "@/components/layout/Icon";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUrlDraft } from "@/lib/navigation/use-url-draft";
import { useScrollMemory } from "@/lib/ui/use-scroll-memory";
import { useMediaQuery } from "@/lib/ui/use-media-query";
import { useBrowserSearch } from "@/lib/corpus/browser-search.client";
import { cachedSource } from "@/lib/storage/source-cache";
import { clearRecentSearches, readRecentSearches, rememberSearch } from "@/lib/storage/recent-searches";
import { db } from "@/lib/storage/db.client";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { WordListCard } from "@/components/source/WordListCard";
import { PronunciationProvider } from "@/components/pronunciation/Pronunciation";
import { GrammarResult, SentenceResult } from "@/components/vocabulary/GrammarResult";
import { useLanguage, useT, useStableT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { lessonPath, parseLessonSlug } from "@/lib/corpus/ids";
import { lessonLabel } from "@/lib/lessons/books";

const groupLabels: Record<IndexKind, string> = { vocabulary: "Vocabulary", grammar: "Grammar", sentences: "Sentences" };
const languageLabels: Record<SearchLanguage | "auto", string> = {
  auto: "Auto",
  hanzi: "Hanzi",
  pinyin: "Pinyin",
  english: "English",
  all: "All",
};
const LANGUAGE_CHOICES = (["auto", ...searchLanguages] as const).map((value) => ({ value, label: languageLabels[value] }));
const TABS: readonly SearchScope[] = ["all", ...SEARCH_KINDS];

/** Language and match: set rarely, so they live behind one filter button. */
function SearchFilters({
  language,
  match,
  onChoose,
}: {
  language: SearchLanguage | "auto";
  match: "contains" | "whole";
  onChoose: (key: "language" | "match", value: string) => void;
}) {
  const t = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button type="button" data-slot="button" variant="outline" size="icon" aria-label={t("Search filters")} className="search-filters-trigger" data-active={language !== "auto" || match !== "contains" ? "" : undefined}>
          <Icon name="filters" size={20} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="search-filters" aria-label={t("Search filters")}>
        <div className="grid gap-2">
          <p className="m-0 text-(length:--type-label) font-semibold" id="search-language-label">
            <T>Search language</T>
          </p>
          <Tabs value={language} onValueChange={(value) => onChoose("language", value)}>
            <TabsList aria-labelledby="search-language-label" className="search-filter-options">
              {LANGUAGE_CHOICES.map((item) => (
                <TabsTrigger key={item.value} value={item.value}>
                  <T>{item.label}</T>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <p className="m-0 small muted">
            <T>Auto searches Hanzi for characters, pinyin for tone marks or numbers, and pinyin and English for plain letters.</T>
          </p>
        </div>
        <div className="grid gap-2">
          <p className="m-0 text-(length:--type-label) font-semibold" id="search-match-label">
            <T>Match</T>
          </p>
          <Tabs value={match} onValueChange={(value) => onChoose("match", value)}>
            <TabsList aria-labelledby="search-match-label" className="search-filter-options">
              <TabsTrigger value="contains">
                <T>Contains</T>
              </TabsTrigger>
              <TabsTrigger value="whole">
                <T>Whole word</T>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/** The lesson being read, from the saved study place. */
function useCurrentLesson() {
  return useLiveQuery(async () => {
    try {
      const place = await db.studyDestinations.get("lesson");
      return parseLessonSlug(place ? /^\/lessons\/([^/?#]+)/u.exec(place.href)?.[1] : undefined);
    } catch {
      return null;
    }
  }, []);
}

/** Empty term: recent searches on this device and a few words from the current lesson. */
function SearchStart({ onPick }: { onPick: (term: string) => void }) {
  const t = useT();
  const [recent, setRecent] = useState<string[]>([]);
  useEffect(() => {
    // Browser storage is read after mount so server and first client render match.
    const timer = setTimeout(() => setRecent(readRecentSearches()), 0);
    return () => clearTimeout(timer);
  }, []);
  const lesson = useCurrentLesson();
  const [suggestions, setSuggestions] = useState<{ lesson: string; words: string[] } | null>(null);
  useEffect(() => {
    if (!lesson) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ kind: "vocabulary", language: "all", match: "contains", q: "", lesson: lessonPath(lesson).slice("/lessons/".length), limit: "6" });
    cachedSource(corpusUrl.search(query))
      .then(async (response) => {
        if (!response.ok) return;
        const words = records(object(await response.json()).data).flatMap((entry) => (text(entry.hanzi) ? [String(entry.hanzi)] : []));
        if (!controller.signal.aborted) setSuggestions({ lesson, words: [...new Set(words)].slice(0, 6) });
      })
      .catch(() => {});
    return () => controller.abort();
  }, [lesson]);
  const words = suggestions && suggestions.lesson === lesson ? suggestions.words : [];
  if (!recent.length && !words.length) {
    return (
      <p className="small muted mt-4">
        <T>Type a word in Hanzi, pinyin or English.</T>
      </p>
    );
  }
  return (
    <div className="search-start grid gap-6 mt-4">
      {recent.length ? (
        <section aria-labelledby="recent-searches-heading">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 id="recent-searches-heading" className="m-0 text-(length:--type-label) font-semibold">
              <T>Recent searches</T>
            </h2>
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => {
                clearRecentSearches();
                setRecent([]);
              }}
            >
              <T>Clear</T>
            </Button>
          </div>
          <ul className="search-chips">
            {recent.map((term) => (
              <li key={term}>
                <Button type="button" variant="secondary" size="sm" onClick={() => onPick(term)}>
                  {term}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {words.length && lesson ? (
        <section aria-labelledby="suggested-searches-heading">
          <h2 id="suggested-searches-heading" className="m-0 mb-2 text-(length:--type-label) font-semibold">
            {t("From {lesson}", { lesson: lessonLabel(t, lesson) })}
          </h2>
          <ul className="search-chips">
            {words.map((word) => (
              <li key={word}>
                <Button type="button" variant="secondary" size="sm" lang="zh-Hans" onClick={() => onPick(word)}>
                  {word}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

type Settled = {
  key: string;
  results: SourceObject[];
  revision: string;
  failed: boolean;
  /** Results in every language when a chosen language found nothing. */
  alternative: number;
};

/** Results of each kind a phone lists under All (vocabulary.css hides the rest); the kind's own tab has every one. */
const PHONE_PREVIEW = 5;

export function SearchPage() {
  return (
    <PronunciationProvider>
      <SearchSurface />
    </PronunciationProvider>
  );
}

function SearchSurface() {
  const t = useT();
  const tStable = useStableT();
  const { language: uiLanguage } = useLanguage();
  const pathname = usePathname();
  const params = useSearchParams();
  const wide = useMediaQuery("(min-width: 1040px)");
  // The term, tab, filters and selected entry live in the URL, so reload,
  // Back/Forward and the return from writing restore the same search.
  const term = params.get("q") ?? "";
  const submitted = term.trim().length > 0;
  const tab = TABS.find((value) => value === params.get("kind")) ?? "all";
  const languageOverride = searchLanguages.find((value) => value === params.get("language"));
  const language = languageOverride ?? detectSearchLanguage(term);
  const match = params.get("match") === "whole" ? "whole" : "contains";
  const selectedId = params.get("item");
  const currentRoute = params.toString() ? `${pathname}?${params}` : pathname;
  const { draft, setDraft, willWrite } = useUrlDraft(term);
  const [attempt, setAttempt] = useState(0);
  const refreshRequest = useRef(false);
  const committed = useRef(term);
  // Each response is stored under the request that produced it, so a stale
  // or aborted response never appears for a different search.
  const requestKey = submitted ? `${language}|${match}|${term}|${attempt}` : "";
  const browser = useBrowserSearch(uiLanguage);
  // With the search on this device, the results are part of this very render.
  const local = useMemo((): (Settled & { tabEntries: SourceObject[] | null }) | null => {
    if (!browser || !submitted) return null;
    const find = (scope: SearchScope, searchLanguage: SearchLanguage): SourceObject[] =>
      browser.search({ scope, query: term, language: searchLanguage, wholeWord: match === "whole", limit: maxSearchLimit });
    const found = find("all", language);
    return {
      key: requestKey,
      results: found,
      revision: browser.revision,
      failed: false,
      alternative: !found.length && languageOverride && languageOverride !== "all" ? find("all", "all").length : 0,
      tabEntries: tab === "all" ? null : find(tab, language).map((entry) => ({ ...entry, index_type: tab })),
    };
  }, [browser, submitted, requestKey, term, tab, language, languageOverride, match]);
  const [settled, setSettled] = useState<Settled | null>(null);
  const [dock, setDock] = useState<HTMLElement | null>(null);
  const current = local ?? (settled?.key === requestKey ? settled : null);
  const busy = submitted && current === null;
  const results = current?.results ?? [];
  const revision = current?.revision ?? "";

  function navigate(next: URLSearchParams, push = false) {
    const href = next.size ? `${pathname}?${next}` : pathname;
    if (push) window.history.pushState(null, "", href);
    else window.history.replaceState(null, "", href);
  }
  function setTerm(value: string, push = false) {
    const next = new URLSearchParams(params);
    if (value.trim()) next.set("q", value);
    else next.delete("q");
    next.delete("item");
    navigate(next, push);
  }

  // Search as you type: a short pause, then the URL (and so the request) follows.
  useEffect(() => {
    if (draft === term || (draft.trim() && !searchableAsYouType(draft))) return;
    const timer = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (draft.trim()) next.set("q", draft);
      else next.delete("q");
      next.delete("item");
      willWrite(next.get("q") ?? "");
      window.history.replaceState(null, "", next.size ? `${pathname}?${next}` : pathname);
    }, typingPause(browser !== null));
    return () => clearTimeout(timer);
  }, [draft, term, pathname, browser, willWrite]);

  useEffect(() => {
    if (!submitted || browser) return;
    const controller = new AbortController();
    const request = (searchLanguage: SearchLanguage) =>
      cachedSource(
        corpusUrl.search(new URLSearchParams({ kind: "all", language: searchLanguage, match, q: term, limit: String(maxSearchLimit) })),
        { refresh: refreshRequest.current },
      ).then(async (response) => {
        if (!response.ok) throw new Error("Search is unavailable");
        return object(await response.json());
      });
    async function load() {
      try {
        const value = await request(language);
        refreshRequest.current = false;
        if (controller.signal.aborted) return;
        const data = records(value.data);
        let alternative = 0;
        if (!data.length && languageOverride && languageOverride !== "all") {
          alternative = records((await request("all")).data).length;
          if (controller.signal.aborted) return;
        }
        setSettled({ key: requestKey, results: data, revision: text(value.corpus_revision) ?? "", failed: false, alternative });
      } catch {
        if (controller.signal.aborted) return;
        setSettled({ key: requestKey, results: [], revision: "", failed: true, alternative: 0 });
      }
    }
    void load();
    return () => controller.abort();
  }, [submitted, requestKey, language, languageOverride, match, term, tStable, uiLanguage, browser]);
  // The All request interleaves kinds under one cap; a chosen tab fetches its
  // own kind so it can list up to the full limit.
  const tabKey = submitted && tab !== "all" ? `${requestKey}|${tab}` : "";
  const [tabList, setTabList] = useState<{ key: string; entries: SourceObject[] } | null>(null);
  useEffect(() => {
    if (!tabKey || tab === "all" || browser) return;
    const controller = new AbortController();
    cachedSource(corpusUrl.search(new URLSearchParams({ kind: tab, language, match, q: term, limit: String(maxSearchLimit) })))
      .then(async (response) => {
        if (!response.ok) throw new Error("Search is unavailable");
        const entries = records(object(await response.json()).data).map((entry) => ({ ...entry, index_type: tab }));
        if (!controller.signal.aborted) setTabList({ key: tabKey, entries });
      })
      .catch(() => {
        // The All results still show this tab's share.
      });
    return () => controller.abort();
  }, [tabKey, tab, language, match, term, browser]);
  const tabEntries = local ? local.tabEntries : tabList?.key === tabKey ? tabList.entries : null;
  const busyList = submitted && current !== null && tab !== "all" && !current.failed && tabEntries === null && results.some((entry) => text(entry.index_type) === tab);
  useScrollMemory(submitted && !busy && !busyList);

  const groups = Object.fromEntries(
    SEARCH_KINDS.map((kind) => {
      const entries = kind === tab && tabEntries ? tabEntries : results.filter((entry) => text(entry.index_type) === kind);
      return [kind, kind === "vocabulary" ? mergeWordSenses(entries) : entries];
    }),
  ) as Record<IndexKind, SourceObject[]>;
  const counts: Record<SearchScope, number> = {
    all: SEARCH_KINDS.reduce((sum, kind) => sum + groups[kind].length, 0),
    vocabulary: groups.vocabulary.length,
    grammar: groups.grammar.length,
    sentences: groups.sentences.length,
  };
  // An empty tab falls back to All rather than showing nothing.
  const shownTab = tab !== "all" && counts[tab] === 0 ? "all" : tab;
  const vocabulary = shownTab === "all" || shownTab === "vocabulary" ? groups.vocabulary : [];
  // Wide screens dock the word detail beside the list, with the first word selected.
  const docked = wide && vocabulary.length > 0;
  const dockedId = docked
    ? vocabulary.some((entry) => String(entry.id) === selectedId)
      ? selectedId
      : String(vocabulary[0].id)
    : selectedId;

  function chooseFilter(key: "language" | "match", value: string) {
    const next = new URLSearchParams(params);
    if (value === "auto" || (key === "match" && value === "contains")) next.delete(key);
    else next.set(key, value);
    next.delete("item");
    navigate(next);
  }
  function chooseTab(value: string) {
    const next = new URLSearchParams(params);
    if (value === "all") next.delete("kind");
    else next.set("kind", value);
    next.delete("item");
    navigate(next);
  }
  function selectEntry(id: string | null) {
    const next = new URLSearchParams(params);
    if (id) {
      next.set("item", id);
      rememberSearch(term);
    } else next.delete("item");
    navigate(next);
  }
  /** Re-runs the current search, bypassing cached content. */
  function retry() {
    refreshRequest.current = true;
    setAttempt((count) => count + 1);
  }
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Read the field itself: text typed before hydration is in the DOM but
    // has not reached `draft` through a change event.
    const field = event.currentTarget.elements.namedItem("q");
    const query = field instanceof HTMLInputElement ? field.value : draft;
    if (query !== draft) setDraft(query);
    rememberSearch(query);
    // Enter commits the term to history once; typing only replaced the entry.
    if (query.trim() === committed.current.trim()) return;
    committed.current = query;
    setTerm(query, true);
  }
  function pick(value: string) {
    committed.current = value;
    setDraft(value);
    rememberSearch(value);
    setTerm(value, true);
  }
  /** Up and Down move through the word list; the docked detail follows. */
  function moveSelection(event: KeyboardEvent<HTMLDivElement>) {
    if (!docked || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
    const rows = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".vocab-row"));
    const at = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (at === -1) return;
    event.preventDefault();
    const target = rows[Math.min(rows.length - 1, Math.max(0, at + (event.key === "ArrowDown" ? 1 : -1)))];
    target.focus();
    target.click();
  }

  const failed = current?.failed ?? false;
  const capped = shownTab === "all" ? results.length >= maxSearchLimit : (tabEntries?.length ?? 0) >= maxSearchLimit;
  return (
    <div className="search-page">
      <h1 className="sr-only">
        <T>Search the textbook</T>
      </h1>
      {/* Phones search here; from 760px the header field is the search field. */}
      <form role="search" onSubmit={submit} className="search-sticky" aria-label={t("Search the textbook")}>
        <InputGroup data-size="search">
          <InputGroupAddon>
            <Icon name="search" size={20} />
          </InputGroupAddon>
          <InputGroupInput
            id="search-query"
            name="q"
            type="search"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={100}
            aria-label={t("Search term")}
            placeholder={t("Search words, grammar, sentences")}
            autoComplete="off"
            enterKeyHint="search"
          />
        </InputGroup>
      </form>
      {!submitted ? (
        <SearchStart onPick={pick} />
      ) : (
        <>
          <div className="search-toolbar">
            <Tabs value={shownTab} onValueChange={chooseTab} className="min-w-0">
              <TabsList aria-label={t("Search in")} className="search-result-tabs" data-segmented-scroll="">
                {TABS.map((value) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    disabled={value !== "all" && counts[value] === 0}
                    aria-label={current ? `${value === "all" ? t("All") : t(groupLabels[value])} ${counts[value]}` : undefined}
                  >
                    {value === "all" ? <T>All</T> : <T>{groupLabels[value]}</T>}
                    {current ? <span className="search-tab-count" aria-hidden="true">{counts[value]}</span> : null}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <SearchFilters language={languageOverride ?? "auto"} match={match} onChoose={chooseFilter} />
          </div>
          {busy || busyList ? (
            <div role="status" aria-label={t("Searching the textbook")} className="grid gap-3 mt-4">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : failed ? (
            <Alert variant="error" className="mt-4">
              <T>Search needs a connection. Reconnect and try again.</T>
              <Button variant="secondary" onClick={retry}>
                <T>Try again</T>
              </Button>
            </Alert>
          ) : results.length === 0 ? (
            <StudyEmpty mascot>
              <h2>
                <T>No matches</T>
              </h2>
              {current?.alternative ? (
                <Button type="button" variant="secondary" onClick={() => chooseFilter("language", "auto")}>
                  {t("{count} matches in other languages. Search all languages", { count: current.alternative })}
                </Button>
              ) : (
                <p>
                  <T>Try another spelling, or fewer characters.</T>
                </p>
              )}
            </StudyEmpty>
          ) : (
            <>
              <p className="search-count" aria-live="polite">
                {capped
                  ? t("Showing the first {count}. Add a character to narrow it.", { count: maxSearchLimit })
                  : t(counts[shownTab] === 1 ? "{count} result" : "{count} results", { count: counts[shownTab] })}
              </p>
              <div className={docked ? "search-layout search-layout-docked" : "search-layout"}>
              <div className="search-results">
                {SEARCH_KINDS.map((kind) => {
                  if (shownTab !== "all" && shownTab !== kind) return null;
                  const entries = groups[kind];
                  if (!entries.length) return null;
                  return (
                    <section className="search-group" key={kind} data-group={kind} data-preview={shownTab === "all" ? "" : undefined}>
                      {shownTab === "all" ? (
                        <h2 className="search-group-title">
                          <T>{groupLabels[kind]}</T>
                          <span className="small muted">{entries.length}</span>
                        </h2>
                      ) : null}
                      {kind === "vocabulary" ? (
                        <div onKeyDown={moveSelection}>
                          <WordListCard className="search-vocabulary-list">
                            <VocabularyList
                              layout="stacked"
                              entries={entries}
                              revision={revision}
                              returnTo={currentRoute}
                              selectedId={dockedId}
                              onSelectedChange={selectEntry}
                              dockTarget={docked ? dock : null}
                            />
                          </WordListCard>
                        </div>
                      ) : (
                        <div className="search-group-results grid gap-3">
                          {entries.map((entry) =>
                            kind === "grammar" ? (
                              <GrammarResult key={String(entry.id)} entry={entry} term={term} />
                            ) : (
                              <SentenceResult key={String(entry.id)} entry={entry} term={term} pronunciation />
                            ),
                          )}
                        </div>
                      )}
                      {shownTab === "all" && entries.length > PHONE_PREVIEW ? (
                        <Button type="button" variant="secondary" className="search-group-more" onClick={() => chooseTab(kind)}>
                          {t("Show all {count}", { count: entries.length })}
                        </Button>
                      ) : null}
                    </section>
                  );
                })}
              </div>
              {docked ? <div ref={setDock} className="search-dock" /> : null}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
