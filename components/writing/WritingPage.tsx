"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  object,
  records,
  text,
  characters,
  findRecord,
} from "@/lib/corpus/content";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
const StrokePractice = dynamic(() => import("./StrokePractice"), {
  ssr: false,
  loading: () => <p role="status">Loading writing practice…</p>,
});
type Selection = {
  character: string;
  sourceItemId?: string;
  revision?: string;
  sourceWord?: string;
  printedPinyin?: string;
};
export function WritingPage() {
  const [selected, setSelected] = useState<Selection | null>(null);
  const [choices, setChoices] = useState<Selection[]>([]);
  const [message, setMessage] = useState(
    "Loading characters from your source vocabulary…",
  );
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    const query = new URLSearchParams(window.location.search);
    const character = query.get("character");
    const source = query.get("source");
    void (async () => {
      const downloaded = await db.lessonDownloads.toArray().catch(() => []);
      const contextual: Selection[] = [];
      if (character && /^\p{Script=Han}$/u.test(character)) {
        const localSource = source
          ? downloaded.find((download) => findRecord(download.payload, source))
          : undefined;
        let sourceRecord =
          localSource && source
            ? findRecord(localSource.payload, source)
            : undefined;
        let directRevision = localSource?.corpusRevision;
        if (source && !sourceRecord && /^dc2-ec1-[a-z0-9-]+$/.test(source)) {
          try {
            const result = await fetch(`/api/corpus/items/${source}`, {
              signal: abort.signal,
            });
            if (result.ok) {
              const envelope = object(await result.json());
              sourceRecord = object(envelope.data);
              directRevision = text(envelope.corpus_revision);
            }
          } catch {
            /* Free writing remains available without claiming an unresolved source link. */
          }
        }
        const ownsCharacter =
          sourceRecord &&
          (characters(text(sourceRecord.hanzi) ?? "").includes(character) ||
            records(object(sourceRecord.content).practice_characters).some(
              (entry) => entry.character === character,
            ));
        if (active)
          setSelected({
            character,
            sourceItemId: ownsCharacter ? (source ?? undefined) : undefined,
            revision: directRevision,
            sourceWord: ownsCharacter ? text(sourceRecord?.hanzi) : undefined,
            printedPinyin: ownsCharacter
              ? text(sourceRecord?.pinyin)
              : undefined,
          });
        if (ownsCharacter && sourceRecord) {
          const word = text(sourceRecord.hanzi);
          const ordered = word
            ? characters(word)
            : records(object(sourceRecord.content).practice_characters).flatMap(
                (entry) => characters(text(entry.character) ?? ""),
              );
          for (const character of ordered)
            contextual.push({
              character,
              sourceItemId: source ?? undefined,
              revision: directRevision,
              sourceWord: word,
              printedPinyin: text(sourceRecord.pinyin),
            });
        }
      }
      let entries = downloaded.flatMap((download) =>
        download.payload.sections
          .filter((section) => section.type === "vocabulary")
          .flatMap((section) => records(section.content.entries)),
      );
      let resultRevision: string | undefined;
      if (!entries.length) {
        const response = await fetch(
          "/api/corpus/search?kind=vocabulary&limit=50",
          { signal: abort.signal },
        );
        if (response.ok) {
          const envelope = object(await response.json());
          entries = records(envelope.data);
          resultRevision = text(envelope.corpus_revision);
        }
      }
      const eligible: Selection[] = [...contextual];
      const seen = new Set(contextual.map((choice) => choice.character));
      for (const entry of entries)
        for (const character of characters(text(entry.hanzi) ?? ""))
          if (!seen.has(character)) {
            seen.add(character);
            eligible.push({
              character,
              sourceItemId: text(entry.id),
              sourceWord: text(entry.hanzi),
              printedPinyin: text(entry.pinyin),
              revision:
                resultRevision ??
                downloaded.find((download) =>
                  findRecord(download.payload, String(entry.id)),
                )?.corpusRevision,
            });
          }
      if (active) {
        setChoices(eligible);
        if (!character && eligible[0]) setSelected(eligible[0]);
        setMessage(
          eligible.length
            ? ""
            : "No source characters are available. Open a vocabulary entry while online, or download a lesson.",
        );
      }
    })().catch(() => {
      if (active)
        setMessage(
          "Source characters are unavailable offline. Open writing from a downloaded lesson.",
        );
    });
    return () => {
      active = false;
      abort.abort();
    };
  }, []);
  const index = choices.findIndex(
    (choice) => choice.character === selected?.character,
  );
  function choose(choice: Selection) {
    setSelected(choice);
    window.history.replaceState(
      null,
      "",
      `/writing?character=${encodeURIComponent(choice.character)}${choice.sourceItemId ? `&source=${choice.sourceItemId}` : ""}`,
    );
  }
  return (
    <div className="practice-region">
      <div className="page-intro">
        <h1>Practice a character</h1>
        <p>Watch its strokes. Then write it yourself.</p>
      </div>
      {selected?.sourceWord ? (
        <p className="small muted">
          Source word: <span lang="zh-Hans">{selected.sourceWord}</span>
          {selected.printedPinyin ? (
            <span className="pinyin"> · {selected.printedPinyin}</span>
          ) : null}
        </p>
      ) : null}
      {choices.length ? (
        <label className="field-label">
          Choose a source character
          <select
            value={selected?.character ?? ""}
            onChange={(event) => {
              const choice = choices.find(
                (choice) => choice.character === event.target.value,
              );
              if (choice) choose(choice);
            }}
          >
            {selected && index < 0 ? (
              <option value={selected.character}>{selected.character}</option>
            ) : null}
            {choices.map((choice) => (
              <option key={choice.character} value={choice.character}>
                {choice.character}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {message ? <p className="notice">{message}</p> : null}
      {selected ? (
        <>
          <div className="toolbar">
            <Button
              variant="secondary"
              disabled={index <= 0}
              onClick={() => choose(choices[index - 1])}
            >
              Previous character
            </Button>
            <Button
              variant="secondary"
              disabled={index < 0 || index >= choices.length - 1}
              onClick={() => choose(choices[index + 1])}
            >
              Next character
            </Button>
          </div>
          <StrokePractice
            key={selected.character}
            character={selected.character}
            sourceItemId={selected.sourceItemId}
            revision={selected.revision}
          />
        </>
      ) : (
        <a className="button button-primary" href="/lessons">
          Choose a lesson
        </a>
      )}
    </div>
  );
}
