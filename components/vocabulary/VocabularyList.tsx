"use client";
import { useRef, useState } from "react";
import {
  object,
  text,
  strings,
  characters,
  type SourceObject,
} from "@/lib/corpus/content";
import { Icon } from "@/components/layout/Icon";
import { db } from "@/lib/storage/db.client";
import { Button } from "@/components/ui/button";
import { StudyAlert as Alert } from "@/components/ui/study-alert";
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { SourceDetails } from "@/components/lessons/SourceDetails";
import { SoundButton } from "@/components/express/Pronunciation";

export function VocabularyList({
  entries,
  revision,
  pronunciation = false,
  sourceLinks = {},
}: {
  entries: SourceObject[];
  revision: string;
  pronunciation?: boolean;
  sourceLinks?: Record<string, string>;
}) {
  const [selected, setSelected] = useState<SourceObject | null>(null);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);
  const notify = (value: string, error = false) => {
    setFailed(error);
    setMessage(value);
  };
  const trigger = useRef<HTMLButtonElement | null>(null);
  async function enroll() {
    if (!selected || !text(selected.id) || !text(selected.hanzi)) return;
    const itemRevision = revision;
    if (!/^[a-f0-9]{64}$/.test(itemRevision)) {
      notify(
        "The source revision is unavailable. Reopen the entry from a lesson or retry while online.",
        true,
      );
      return;
    }
    try {
      const { enrollVocabulary } = await import("@/lib/review/fsrs");
      const existing = await db.reviewCards.get(
        `vocab:${selected.id}:recognition`,
      );
      if (existing && existing.corpusRevision !== itemRevision) {
        notify(
          "This card was saved from a different corpus revision. Its saved meaning is retained; review it before replacing.",
          true,
        );
        return;
      }
      const added = await enrollVocabulary(
        {
          id: String(selected.id),
          hanzi: String(selected.hanzi),
          pinyin: text(selected.pinyin),
          meaning: text(object(selected.definitions).en),
        },
        itemRevision,
      );
      notify(
        added
          ? "Added to your vocabulary review."
          : "This entry is already in your review.",
      );
    } catch {
      notify(
        "This device could not save the review card. Check browser storage and retry.",
        true,
      );
    }
  }
  const selectedMeasureWords = strings(selected?.measure_words);
  return (
    <>
      <div>
        {entries.map((entry, index) => {
          const measureWords = strings(entry.measure_words);
          return (
            <div key={text(entry.id) ?? index} className={pronunciation ? "express-word-row" : undefined}>
            <button
              type="button"
              className="vocab-row"
              onClick={(event) => {
                trigger.current = event.currentTarget;
                setSelected(entry);
                notify("");
              }}
              aria-label={`Explore ${text(entry.hanzi) ?? "source vocabulary entry"}`}
            >
              <span lang="zh-Hans" className="zh">
                {text(entry.hanzi) ?? "Word not supplied"}
              </span>
              {text(entry.pinyin) ? (
                <span className="pinyin">{text(entry.pinyin)}</span>
              ) : (
                <span className="small muted">Pinyin not supplied</span>
              )}
              <Icon name="arrow" />
              {text(object(entry.definitions).en) || measureWords.length ? (
                <span className="vocab-context">
                  <span className="meaning">{text(object(entry.definitions).en) ?? (pronunciation ? "Meaning not supplied" : "")}</span>
                  {pronunciation && entry.group === "proper_name" ? <span className="small muted">Proper name</span> : null}
                  {measureWords.length ? (
                    <span className="vocab-measure-words">
                      Measure words: <span lang="zh-Hans">{measureWords.join(" / ")}</span>
                    </span>
                  ) : null}
                </span>
              ) : null}
            </button>
            {pronunciation && text(entry.hanzi) ? <SoundButton id={String(entry.id)} hanzi={String(entry.hanzi)} /> : null}
            </div>
          );
        })}
      </div>
      <Sheet
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="vocabulary-sheet"
          showCloseButton={false}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
        >
          <SheetClose asChild>
            <Button variant="ghost" size="icon" className="sheet-close" aria-label="Close vocabulary">
              <Icon name="close" />
            </Button>
          </SheetClose>
          <SheetTitle className="sheet-title" lang="zh-Hans">
            {text(selected?.hanzi) ?? "Vocabulary"}
          </SheetTitle>
          <SheetDescription className="pinyin">
            {text(selected?.pinyin) ?? "Printed pinyin not supplied"}
          </SheetDescription>
          <p className="meaning">
            {text(object(selected?.definitions).en) ??
              "Meaning not supplied in the source."}
          </p>
          {selectedMeasureWords.length ? (
            <p className="meaning">
              Measure words: <span lang="zh-Hans">{selectedMeasureWords.join(" / ")}</span>
            </p>
          ) : null}
          {strings(selected?.part_of_speech).length ? (
            <p className="small muted">
              {strings(selected?.part_of_speech).join(", ")}
            </p>
          ) : null}
          <h3>Practice one character</h3>
          <div className="chips">
            {characters(text(selected?.hanzi) ?? "").map((character) => (
              <Button asChild variant="outline" className="character-chip" key={character}>
                <a
                  href={`/writing?character=${encodeURIComponent(character)}${text(selected?.id) ? `&source=${encodeURIComponent(String(selected?.id))}` : ""}`}
                  lang="zh-Hans"
                  aria-label={`Practice writing ${character}`}
                >
                  {character}
                </a>
              </Button>
            ))}
          </div>
          {text(selected?.id) ? (
            <Button variant="secondary" onClick={enroll}>
              Add to vocabulary review
            </Button>
          ) : (
            <p className="small muted">
              This source entry has no canonical ID; review enrollment is
              unavailable.
            </p>
          )}
          {message ? (
            <Alert
              variant={failed ? "error" : "success"}
              role={failed ? undefined : "status"}
            >
              {message}
            </Alert>
          ) : null}
          {selected && sourceLinks[String(selected.id)] ? (
            <Button asChild variant="link"><a href={sourceLinks[String(selected.id)]}>Open original source</a></Button>
          ) : null}
          <SourceDetails
            source={object(selected?.source)}
            verification={object(selected?.verification)}
            id={text(selected?.id)}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
