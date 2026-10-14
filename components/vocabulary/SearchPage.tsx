"use client";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/storage/db.client";
import { object, records, text, type SourceObject } from "@/lib/corpus/content";
import { VocabularyList } from "./VocabularyList";
import { SourceContent } from "@/components/lessons/SourceContent";
import { Button } from "@/components/ui/button";

export function SearchPage() {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("vocabulary");
  const [results, setResults] = useState<SourceObject[]>([]);
  const [revision, setRevision] = useState("");
  const [revisionByItemId, setRevisionByItemId] = useState<
    Record<string, string>
  >({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  async function search(event?: React.FormEvent) {
    event?.preventDefault();
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/corpus/search?kind=${kind}&q=${encodeURIComponent(query)}&limit=30`,
        { signal: controller.signal },
      );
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
      const entries =
        kind === "vocabulary"
          ? downloads.flatMap((download) =>
              download.payload.sections
                .filter((section) => section.type === "vocabulary")
                .flatMap((section) => records(section.content.entries)),
            )
          : [];
      const matches = entries
        .filter((entry) =>
          [
            text(entry.hanzi),
            text(entry.pinyin),
            text(object(entry.definitions).en),
          ].some((value) => value?.toLocaleLowerCase().includes(term)),
        )
        .slice(0, 30);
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
          kind === "vocabulary"
            ? "Searching vocabulary in downloaded lessons only."
            : "Grammar and sentence index search need a connection. Read these sections in a saved lesson.",
        );
      }
    } finally {
      if (abort.current === controller) setBusy(false);
    }
  }
  return (
    <>
      <div className="page-intro">
        <h1>Explore the source</h1>
        <p>Find vocabulary, grammar, and sentences in your mounted lessons.</p>
      </div>
      <label className="field-label" htmlFor="search-kind">
        Search in
      </label>
      <select
        id="search-kind"
        value={kind}
        onChange={(event) => {
          setKind(event.target.value);
          setResults([]);
        }}
      >
        <option value="vocabulary">Vocabulary</option>
        <option value="grammar">Grammar</option>
        <option value="sentences">Sentences</option>
      </select>
      <form className="search-form" onSubmit={(event) => void search(event)}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          maxLength={100}
          aria-label="Search Chinese, printed pinyin, or source meanings"
          placeholder="Chinese, pinyin, or a source term"
        />
        <Button disabled={busy} type="submit">
          {busy ? "Searching…" : "Search"}
        </Button>
      </form>
      {message ? (
        <p role="status" className="small muted">
          {message}
        </p>
      ) : null}
      {kind === "vocabulary" ? (
        <VocabularyList
          entries={results}
          revision={revision}
          revisionByItemId={revisionByItemId}
        />
      ) : (
        results.map((entry) => (
          <section className="lesson-section" key={String(entry.id)}>
            <SourceContent
              value={Object.fromEntries(
                Object.entries(entry).filter(
                  ([key]) => !["lesson_id", "section_id"].includes(key),
                ),
              )}
            />
            <a
              className="button button-secondary"
              href={`/lessons/${entry.lesson_number}#${entry.section_id}`}
            >
              Open source section
            </a>
          </section>
        ))
      )}
    </>
  );
}
