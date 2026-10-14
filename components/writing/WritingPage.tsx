"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  object,
  records,
  text,
  characters,
  type SourceObject,
} from "@/lib/corpus/content";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import { LabeledField as Field } from "@/components/ui/labeled-field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Icon } from "@/components/layout/Icon";
import { Skeleton } from "@/components/ui/skeleton";
const StrokePractice = dynamic(() => import("./StrokePractice"), {
  ssr: false,
  loading: () => (
    <div role="status">
      <p>Loading writing practice…</p>
      <Skeleton className="large" />
    </div>
  ),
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
  const [tone, setTone] = useState<"info" | "warning" | "error">("info");
  useEffect(() => {
    let active = true;
    const abort = new AbortController();
    const query = new URLSearchParams(window.location.search);
    const character = query.get("character");
    const source = query.get("source");
    void (async () => {
      const contextual: Selection[] = [];
      if (character && /^\p{Script=Han}$/u.test(character)) {
        let sourceRecord: SourceObject | undefined;
        let directRevision: string | undefined;
        if (source && /^dc2-ec1-[a-z0-9-]+$/.test(source)) {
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
      // One selection per character, in lesson order, from the corpus
      // character index. The contextual source word leads the list.
      const eligible: Selection[] = [...contextual];
      const seen = new Set(contextual.map((choice) => choice.character));
      const response = await fetch("/api/corpus/characters", {
        signal: abort.signal,
      }).catch(() => null);
      if (abort.signal.aborted) return;
      if (!response?.ok) {
        if (active) {
          setTone("error");
          setMessage("Source characters need a connection. Reconnect and try again.");
        }
        return;
      }
      const envelope = object(await response.json());
      const resultRevision = text(envelope.corpus_revision);
      for (const record of records(envelope.data)) {
        const character = text(record.character);
        if (!character || seen.has(character)) continue;
        seen.add(character);
        eligible.push({
          character,
          sourceItemId: text(record.id),
          sourceWord: text(record.hanzi),
          printedPinyin: text(record.pinyin),
          revision: resultRevision,
        });
      }
      if (active) {
        setChoices(eligible);
        if (!character && eligible[0]) setSelected(eligible[0]);
        setTone("warning");
        setMessage(
          eligible.length ? "" : "No source characters are available.",
        );
      }
    })().catch(() => {
      if (active) {
        setTone("error");
        setMessage("Source characters need a connection. Reconnect and try again.");
      }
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
        <p className="small muted practice-meta">
          Source word: <span lang="zh-Hans">{selected.sourceWord}</span>
          {selected.printedPinyin ? (
            <span className="pinyin"> · {selected.printedPinyin}</span>
          ) : null}
        </p>
      ) : null}
      {choices.length ? (
        <div className="practice-nav">
          <Button
            variant="secondary"
            size="icon"
            aria-label="Previous character"
            disabled={index <= 0}
            onClick={() => choose(choices[index - 1])}
          >
            <Icon name="previous" />
          </Button>
          <Field label="Choose a source character" htmlFor="writing-character">
            <Select
              value={selected?.character ?? ""}
              onValueChange={(value) => {
                const choice = choices.find(
                  (choice) => choice.character === value,
                );
                if (choice) choose(choice);
              }}
            >
              <SelectTrigger id="writing-character" lang="zh-Hans">
                <SelectValue placeholder="Choose a character" />
              </SelectTrigger>
              <SelectContent position="popper" align="start" lang="zh-Hans">
                {selected && index < 0 ? (
                  <SelectItem value={selected.character}>{selected.character}</SelectItem>
                ) : null}
                {choices.map((choice) => (
                  <SelectItem key={choice.character} value={choice.character}>
                    {choice.character}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Button
            variant="secondary"
            size="icon"
            aria-label="Next character"
            disabled={index < 0 || index >= choices.length - 1}
            onClick={() => choose(choices[index + 1])}
          >
            <Icon name="next" />
          </Button>
        </div>
      ) : null}
      {message ? (
        <Alert variant={tone} role={tone === "error" ? undefined : "status"}>
          {message}
        </Alert>
      ) : null}
      {selected ? (
        <StrokePractice
          key={selected.character}
          character={selected.character}
          sourceItemId={selected.sourceItemId}
          revision={selected.revision}
        />
      ) : (
        <Button asChild>
          <a href="/lessons">Choose a lesson</a>
        </Button>
      )}
    </div>
  );
}
