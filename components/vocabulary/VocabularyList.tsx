"use client";
import * as Dialog from "@radix-ui/react-dialog";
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
import { SourceDetails } from "@/components/lessons/SourceDetails";

export function VocabularyList({
  entries,
  revision,
  revisionByItemId,
}: {
  entries: SourceObject[];
  revision: string;
  revisionByItemId?: Record<string, string>;
}) {
  const [selected, setSelected] = useState<SourceObject | null>(null);
  const [message, setMessage] = useState("");
  const trigger = useRef<HTMLButtonElement | null>(null);
  async function enroll() {
    if (!selected || !text(selected.id) || !text(selected.hanzi)) return;
    const itemRevision = revisionByItemId?.[String(selected.id)] ?? revision;
    if (!/^[a-f0-9]{64}$/.test(itemRevision)) {
      setMessage(
        "The source revision is unavailable. Reopen the entry from a lesson or retry while online.",
      );
      return;
    }
    try {
      const { enrollVocabulary } = await import("@/lib/review/fsrs");
      const existing = await db.reviewCards.get(
        `vocab:${selected.id}:recognition`,
      );
      if (existing && existing.corpusRevision !== itemRevision) {
        setMessage(
          "This card was saved from a different corpus revision. Its saved meaning is retained; review it before replacing.",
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
      setMessage(
        added
          ? "Added to your vocabulary review."
          : "This entry is already in your review.",
      );
    } catch {
      setMessage(
        "This device could not save the review card. Check browser storage and retry.",
      );
    }
  }
  return (
    <>
      <div>
        {entries.map((entry, index) => (
          <button
            key={text(entry.id) ?? index}
            type="button"
            className="vocab-row"
            onClick={(event) => {
              trigger.current = event.currentTarget;
              setSelected(entry);
              setMessage("");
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
            {text(object(entry.definitions).en) ? (
              <span className="meaning">
                {text(object(entry.definitions).en)}
              </span>
            ) : null}
          </button>
        ))}
      </div>
      <Dialog.Root
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="sheet-overlay" />
          <Dialog.Content
            className="sheet"
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              trigger.current?.focus();
            }}
          >
            <Dialog.Close className="sheet-close" aria-label="Close vocabulary">
              <Icon name="close" />
            </Dialog.Close>
            <Dialog.Title className="sheet-title" lang="zh-Hans">
              {text(selected?.hanzi) ?? "Vocabulary"}
            </Dialog.Title>
            <Dialog.Description className="pinyin">
              {text(selected?.pinyin) ?? "Printed pinyin not supplied"}
            </Dialog.Description>
            <p className="meaning">
              {text(object(selected?.definitions).en) ??
                "Meaning not supplied in the source."}
            </p>
            {strings(selected?.part_of_speech).length ? (
              <p className="small muted">
                {strings(selected?.part_of_speech).join(", ")}
              </p>
            ) : null}
            <h3>Practice one character</h3>
            <div className="chips">
              {characters(text(selected?.hanzi) ?? "").map((character) => (
                <a
                  key={character}
                  className="character-chip"
                  href={`/writing?character=${encodeURIComponent(character)}${text(selected?.id) ? `&source=${encodeURIComponent(String(selected?.id))}` : ""}`}
                  lang="zh-Hans"
                  aria-label={`Practice writing ${character}`}
                >
                  {character}
                </a>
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
              <p role="status" className="notice">
                {message}
              </p>
            ) : null}
            <SourceDetails
              source={object(selected?.source)}
              verification={object(selected?.verification)}
              id={text(selected?.id)}
            />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
