"use client";
import { useEffect, useMemo, useState } from "react";
import { useT } from "@/lib/i18n/LanguageProvider";
import { collectStepStudyAids } from "@/lib/express/study-aids";
import { useAppPreferences } from "@/lib/storage/preferences";
import { GeChan } from "../GeChan";

/** Points whose note already showed or was closed during this visit to the app. */
const handled = new Set<string>();
/** How long the learner dwells on important material before Ge-chan speaks up. */
const dwellMs = 4000;

/**
 * Ge-chan offers the reviewed study aid for important material, such as a
 * grammar point, a few seconds after the learner settles on it. The same point
 * is not offered again until the next visit, and the Ge-chan setting turns it off.
 */
export function StudyAidGeChan({
  noteId,
  hanzi,
  pinyin,
  grammarId,
  bookId,
}: {
  noteId: string;
  hanzi?: string;
  pinyin?: string | null;
  grammarId?: string;
  bookId?: string;
}) {
  const t = useT();
  const preferences = useAppPreferences();
  const aid = useMemo(
    () => collectStepStudyAids({ hanzi, pinyin, grammarId, bookId })[0] ?? null,
    [hanzi, pinyin, grammarId, bookId],
  );
  const [shown, setShown] = useState(false);
  const eligible = Boolean(aid) && preferences?.funFact === true && !handled.has(noteId);
  useEffect(() => {
    if (!eligible) return;
    const timer = setTimeout(() => setShown(true), dwellMs);
    return () => clearTimeout(timer);
  }, [eligible, noteId]);
  if (!aid || !shown || handled.has(noteId)) return null;
  return (
    <GeChan
      eyebrow={aid.kind === "tone" ? "Tone note" : "Study tip"}
      title={aid.title}
      body={aid.body}
      attribution={t("Study tip")}
      label={t("Study tip from Ge-chan")}
      announcement={t("Study tip: {title}", { title: aid.title })}
      onLeave={() => {
        handled.add(noteId);
        setShown(false);
      }}
    />
  );
}
