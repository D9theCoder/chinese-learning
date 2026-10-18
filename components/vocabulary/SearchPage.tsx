"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type {
  IndexKind,
  SearchLanguage,
  SearchScope,
} from "@/lib/corpus/repository";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { VocabularyList } from "./VocabularyList";
import { SourceContent } from "@/components/lessons/SourceContent";
import { Button } from "@/components/ui/button";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Input } from "@/components/ui/input";
import { Icon } from "@/components/layout/Icon";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { Card } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useScrollMemory } from "@/components/express/use-scroll-memory";
import { cachedSource } from "@/lib/storage/source-cache";

/** Result groups, in the order an all-source search presents them. */
const RESULT_GROUPS: ReadonlyArray<{ kind: IndexKind; label: string }> = [
  { kind: "vocabulary", label: "Vocabulary" },
  { kind: "grammar", label: "Grammar" },
  { kind: "sentences", label: "Sentences" },
];
const SCOPES: ReadonlyArray<{ value: SearchScope; label: string }> = [
  ...RESULT_GROUPS.map(({ kind, label }) => ({ value: kind, label })),
  { value: "all", label: "All" },
];
const LANGUAGES: ReadonlyArray<{ value: SearchLanguage; label: string }> = [
  { value: "hanzi", label: "Hanzi" },
  { value: "pinyin", label: "Pinyin" },
  { value: "english", label: "English" },
  { value: "all", label: "All" },
];

export function SearchPage() {
  const pathname = usePathname();
  const params = useSearchParams();
  // The submitted term, scope, language, and selected entry live in the URL, so
  // reload, Back/Forward, and the return from writing restore the same search.
  const submitted = params.has("q");
  const term = params.get("q") ?? "";
  const kind = SCOPES.find((scope) => scope.value === params.get("kind"))?.value ?? "all";
  const language = LANGUAGES.find((option) => option.value === params.get("language"))?.value ?? "all";
  const selectedId = params.get("item");
  const currentRoute = params.toString() ? `${pathname}?${params}` : pathname;
  const [draft, setDraft] = useState(term);
  const [draftSource, setDraftSource] = useState(term);
  const [attempt, setAttempt] = useState(0);
  const refreshRequest = useRef(false);
  // Each response is stored under the request that produced it. Loading and
  // visible results are derived from whether that key is the current request,
  // so a stale or aborted response never appears for a different search.
  const requestKey = submitted ? `${kind}|${language}|${term}|${attempt}` : "";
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
    const query = new URLSearchParams({ kind, language, q: term, limit: "30" });
    async function load() {
      try {
        const refresh = refreshRequest.current;
        refreshRequest.current = false;
        const response = await cachedSource(`/api/corpus/search?${query}`, { refresh });
        if (!response.ok) throw new Error("Search is unavailable");
        const value = object(await response.json());
        if (controller.signal.aborted) return;
        const data = records(value.data);
        setSettled({
          key: requestKey,
          results: data,
          revision: text(value.corpus_revision) ?? "",
          message: data.length
            ? "Up to 30 matching source records."
            : "No source matches. Try another spelling or term.",
          tone: "info",
        });
      } catch {
        if (controller.signal.aborted) return;
        setSettled({
          key: requestKey,
          results: [],
          revision: "",
          message: "Search needs a connection. Reconnect and try again.",
          tone: "error",
        });
      }
    }
    void load();
    return () => controller.abort();
  }, [submitted, requestKey, kind, language, term]);
  // Restores list position once the matching results are ready. The key
  // includes the search, so a new search starts at its own results.
  useScrollMemory(submitted && !busy && (results.length > 0 || message !== ""));
  function navigate(next: URLSearchParams) {
    window.history.replaceState(null, "", `${pathname}?${next}`);
  }
  function chooseScope(key: "kind" | "language", value: string) {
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(params);
    next.set("q", draft);
    next.delete("item");
    if (submitted && draft === term) {
      refreshRequest.current = true;
      setAttempt((count) => count + 1);
    }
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
    <section className="lesson-section" key={String(entry.id)}>
      <Card className="reading-card">
        <SourceContent
          context={`Lesson ${entry.lesson_number} · ${text(entry.topic_zh) ?? text(entry.hanzi) ?? String(entry.id)}`}
          value={Object.fromEntries(
            Object.entries(entry).filter(
              ([key]) => !["lesson_id", "section_id", "index_type"].includes(key),
            ),
          )}
        />
        <Button asChild variant="secondary">
          <a href={`/lessons/${entry.lesson_number}?view=source#source-${entry.id}`}>
            Open source section
          </a>
        </Button>
      </Card>
    </section>
  );
  return (
    <>
      <div className="page-intro">
        <Button asChild variant="link"><a href="/express"><Icon name="back" />Back to Express Learn</a></Button>
        <h1>Explore the source</h1>
        <p>Find vocabulary, grammar, and sentences in your lessons.</p>
      </div>
      <Tabs
        value={kind}
        onValueChange={(value) => chooseScope("kind", value)}
        className="search-scope"
      >
        <TabsContent value={kind} className="search-scope-panel">
          <FieldSet className="field search-scope-field">
            <FieldLegend variant="label" className="mb-0">
              Search in
            </FieldLegend>
            <TabsList
              aria-label="Search in"
              className="search-tabs-list grid w-full grid-cols-4"
            >
              {SCOPES.map((scope) => (
                <TabsTrigger key={scope.value} value={scope.value}>
                  {scope.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </FieldSet>
          <Tabs
            value={language}
            onValueChange={(value) => chooseScope("language", value)}
            className="search-scope search-scope-language"
          >
            <FieldSet className="field search-scope-field">
              <FieldLegend variant="label" className="mb-0">
                Search language
              </FieldLegend>
              <TabsList
                aria-label="Search language"
                className="search-tabs-list grid w-full grid-cols-4"
              >
                {LANGUAGES.map((item) => (
                  <TabsTrigger key={item.value} value={item.value}>
                    {item.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </FieldSet>
            <TabsContent value={language} className="search-results">
              <form onSubmit={submit}>
                <Field label="Search term" htmlFor="search-query">
                  <div className="search-form">
                    <Input
                      id="search-query"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      maxLength={100}
                      placeholder="Enter a term"
                    />
                    <Button disabled={busy} type="submit">
                      <Icon name="search" size={18} />
                      {busy ? "Searching..." : "Search"}
                    </Button>
                  </div>
                </Field>
              </form>
              {message ? (
                <Alert variant={tone}>
                  {message}
                  {tone === "error" ? (
                    <Button variant="secondary" onClick={() => { refreshRequest.current = true; setAttempt((count) => count + 1); }}>
                      Try again
                    </Button>
                  ) : null}
                </Alert>
              ) : null}
              {selectionUnavailable ? (
                <Alert variant="warning">
                  That vocabulary entry is not in these results. Search again or choose another entry.
                </Alert>
              ) : null}
              {busy ? (
                <div role="status" aria-label="Searching the source">
                  <Skeleton />
                  <Skeleton />
                </div>
              ) : tone !== "error" && message && results.length === 0 ? (
                <Empty className="study-empty">
                  <h2>No matching results</h2>
                  <p>Try another term.</p>
                </Empty>
              ) : null}
              {kind === "all"
                ? RESULT_GROUPS.map(({ kind: group, label }) => {
                    const entries = results.filter(
                      (entry) => text(entry.index_type) === group,
                    );
                    if (!entries.length) return null;
                    return (
                      <section className="search-group" key={group}>
                        <h2 className="search-group-title">
                          {label}
                          <span className="small muted">{entries.length}</span>
                        </h2>
                        {group === "vocabulary" ? (
                          <Card className="search-vocabulary-list">
                            <VocabularyList
                              layout="stacked"
                              entries={entries}
                              revision={revision}
                              returnTo={currentRoute}
                              selectedId={selectedId}
                              onSelectedChange={selectEntry}
                            />
                          </Card>
                        ) : (
                          entries.map(sourceResult)
                        )}
                      </section>
                    );
                  })
                : kind === "vocabulary" ? (
                    <Card className="search-vocabulary-list">
                      <VocabularyList
                        layout="stacked"
                        entries={results}
                        revision={revision}
                        returnTo={currentRoute}
                        selectedId={selectedId}
                        onSelectedChange={selectEntry}
                      />
                    </Card>
                  ) : (
                    results.map(sourceResult)
                  )}
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>
    </>
  );
}
