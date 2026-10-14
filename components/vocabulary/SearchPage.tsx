"use client";
import { useEffect, useRef, useState } from "react";
import type {
  IndexKind,
  SearchLanguage,
  SearchScope,
} from "@/lib/corpus/repository";
import { db } from "@/lib/storage/db.client";
import {
  normalizePinyin,
  object,
  records,
  text,
  type SourceObject,
} from "@/lib/corpus/content";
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
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<SearchScope>("all");
  const [language, setLanguage] = useState<SearchLanguage>("all");
  const [results, setResults] = useState<SourceObject[]>([]);
  const [revision, setRevision] = useState("");
  const [revisionByItemId, setRevisionByItemId] = useState<
    Record<string, string>
  >({});
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"info" | "warning" | "error">("info");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  function clearSearchResults() {
    abort.current?.abort();
    abort.current = null;
    setResults([]);
    setMessage("");
    setBusy(false);
  }
  async function search(event?: React.FormEvent) {
    event?.preventDefault();
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setMessage("");
    setResults([]);
    setTone("info");
    try {
      const params = new URLSearchParams({
        kind,
        language,
        q: query,
        limit: "30",
      });
      const response = await fetch(`/api/corpus/search?${params}`, {
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Search is unavailable");
      const value = object(await response.json());
      if (abort.current !== controller) return;
      setResults(records(value.data));
      setRevision(text(value.corpus_revision) ?? "");
      setRevisionByItemId({});
      setMessage(
        records(value.data).length
          ? "Up to 30 matching source records."
          : "No source matches. Try another spelling or term.",
      );
    } catch {
      if (controller.signal.aborted) return;
      const downloads = await db.lessonDownloads.toArray().catch(() => []);
      const term = query.normalize("NFC").toLocaleLowerCase();
      const pinyinTerm = normalizePinyin(query);
      const offlineVocabulary = kind === "vocabulary" || kind === "all";
      const entries = offlineVocabulary
        ? downloads.flatMap((download) =>
            download.payload.sections
              .filter((section) => section.type === "vocabulary")
              .flatMap((section) => records(section.content.entries)),
          )
        : [];
      const matches = entries
        .filter((entry) => {
          const hanzi = text(entry.hanzi);
          const pinyin = text(entry.pinyin);
          const english = text(object(entry.definitions).en);
          const matchesHanzi =
            (language === "hanzi" || language === "all") &&
            Boolean(hanzi?.toLocaleLowerCase().includes(term));
          const matchesEnglish =
            (language === "english" || language === "all") &&
            Boolean(english?.toLocaleLowerCase().includes(term));
          const matchesPinyin =
            (language === "pinyin" || language === "all") &&
            pinyin !== undefined &&
            normalizePinyin(pinyin).includes(pinyinTerm);
          return matchesHanzi || matchesPinyin || matchesEnglish;
        })
        .slice(0, 30)
        .map((entry) => ({ ...entry, index_type: "vocabulary" }));
      if (abort.current === controller) {
        setResults(matches);
        setRevision("");
        setRevisionByItemId(
          Object.fromEntries(
            downloads.flatMap((download) =>
              download.payload.sections
                .filter((section) => section.type === "vocabulary")
                .flatMap((section) =>
                  records(section.content.entries)
                    .filter((entry) => text(entry.id))
                    .map((entry) => [
                      String(entry.id),
                      download.corpusRevision,
                    ]),
                ),
            ),
          ),
        );
        setMessage(
          offlineVocabulary
            ? entries.length
              ? kind === "all"
                ? "Searching downloaded vocabulary only. Reconnect to search grammar and sentences."
                : "Searching vocabulary in downloaded lessons only."
              : "Search is unavailable, and no downloaded vocabulary is available on this device. Reconnect and retry."
            : "Grammar and sentence index search need a connection. Read these sections in a saved lesson.",
        );
        setTone(offlineVocabulary && entries.length ? "warning" : "error");
      }
    } finally {
      if (abort.current === controller) setBusy(false);
    }
  }
  const sourceResult = (entry: SourceObject) => (
    <section className="lesson-section" key={String(entry.id)}>
      <Card className="reading-card">
        <SourceContent
          value={Object.fromEntries(
            Object.entries(entry).filter(
              ([key]) => !["lesson_id", "section_id", "index_type"].includes(key),
            ),
          )}
        />
        <Button asChild variant="secondary">
          <a href={`/lessons/${entry.lesson_number}#${entry.section_id}`}>
            Open source section
          </a>
        </Button>
      </Card>
    </section>
  );
  return (
    <>
      <div className="page-intro">
        <h1>Explore the source</h1>
        <p>Find vocabulary, grammar, and sentences in your lessons.</p>
      </div>
      <Tabs
        value={kind}
        onValueChange={(value) => {
          clearSearchResults();
          setKind(value as SearchScope);
        }}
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
            onValueChange={(value) => {
              clearSearchResults();
              setLanguage(value as SearchLanguage);
            }}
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
              <form onSubmit={(event) => void search(event)}>
                <Field label="Search term" htmlFor="search-query">
                  <div className="search-form">
                    <Input
                      id="search-query"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      maxLength={100}
                      placeholder="Enter a term"
                    />
                    <Button disabled={busy} type="submit">
                      <Icon name="search" size={18} />
                      {busy ? "Searching…" : "Search"}
                    </Button>
                  </div>
                </Field>
              </form>
              {message ? <Alert variant={tone}>{message}</Alert> : null}
              {busy ? (
                <div role="status" aria-label="Searching the source">
                  <Skeleton />
                  <Skeleton />
                </div>
              ) : message && results.length === 0 ? (
                <Empty className="study-empty">
                  <h2>No matching results</h2>
                  <p>
                    {tone === "error"
                      ? "Reconnect to search the full source, or open a downloaded lesson."
                      : "Try another term."}
                  </p>
                  {tone === "error" ? (
                    <Button asChild variant="secondary">
                      <a href="/study">Open downloaded study</a>
                    </Button>
                  ) : null}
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
                          <VocabularyList
                            entries={entries}
                            revision={revision}
                            revisionByItemId={revisionByItemId}
                          />
                        ) : (
                          entries.map(sourceResult)
                        )}
                      </section>
                    );
                  })
                : kind === "vocabulary" ? (
                    <VocabularyList
                      entries={results}
                      revision={revision}
                      revisionByItemId={revisionByItemId}
                    />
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
