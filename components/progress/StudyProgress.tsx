"use client";
import Link from "next/link";

import { useId, useState } from "react";
import { Bookmark, Check, Circle, CircleCheck, CircleDashed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StudyAlert } from "@/components/ui/study-alert";
import { characters } from "@/lib/corpus/content";
import { useWritingProgress, type WritingStatus } from "@/lib/progress/writing";
import { toggleStudyMark, type StudyMarkState } from "@/lib/progress/study-marks";
import { writingHref } from "@/lib/navigation/return-context";

export const writingLabels: Record<WritingStatus, string> = {
  neutral: "Writing not finished",
  practiced: "Written · with mistakes",
  perfect: "Written · no mistakes",
};

export function WritingBadge({ status }: { status: WritingStatus }) {
  const StatusIcon = status === "perfect" ? CircleCheck : status === "practiced" ? CircleDashed : Circle;
  return <Badge variant="secondary" className="writing-status study-state" data-state={status} style={{ borderWidth: 0, whiteSpace: "normal" }}>
    <StatusIcon size={15} style={{ width: 15, height: 15 }} aria-hidden="true" />{writingLabels[status]}
  </Badge>;
}
/** Shared explanation of the same saved writing states used by every word list. */
export function WritingStatusKey() {
  return <details className="writing-status-key">
    <summary>Writing status key</summary>
    <ul className="writing-legend source-list">
      <li><WritingBadge status="neutral" /></li>
      <li><WritingBadge status="practiced" /></li>
      <li><WritingBadge status="perfect" /></li>
    </ul>
    <p className="small muted">The latest completed attempt sets each character’s status. A word is finished when every distinct character is finished.</p>
  </details>;
}


/** Reading-list cue: icon-only when neutral, text retained when finished. */
export function WritingCue({ status }: { status: WritingStatus }) {
  const StatusIcon = status === "perfect" ? CircleCheck : status === "practiced" ? CircleDashed : Circle;
  if (status === "neutral") {
    return <span className="writing-cue study-state" data-state={status}>
      <StatusIcon size={15} aria-hidden="true" />
      <span className="sr-only">{writingLabels.neutral}</span>
    </span>;
  }
  return <span className="writing-cue study-state" data-state={status}>
    <StatusIcon size={15} aria-hidden="true" />{writingLabels[status]}
  </span>;
}

export function StudyActions({ id, label, mark, allowStudied = false, compact = false, unavailable = false }: {
  id: string;
  label: string;
  mark?: StudyMarkState;
  allowStudied?: boolean;
  compact?: boolean;
  unavailable?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function toggle(field: "flagged" | "studied") {
    setBusy(true);
    setError("");
    try { await toggleStudyMark(id, field); }
    catch { setError("Could not save. Check browser storage and retry."); }
    finally { setBusy(false); }
  }
  return <div className="study-actions">
    {allowStudied && <Button variant="secondary" aria-pressed={mark?.studied ?? false} disabled={busy || unavailable}
      className={mark?.studied ? "study-state" : undefined} data-state={mark?.studied ? "perfect" : undefined}
      onClick={() => void toggle("studied")}><Check size={16} aria-hidden="true" />{mark?.studied ? "Studied · undo" : "Mark studied"}</Button>}
    <Button variant="ghost" size={compact ? "icon" : "default"} disabled={busy || unavailable}
      className={mark?.flagged ? "study-flagged" : undefined}
      aria-label={compact
        ? `${mark?.flagged ? "Unflag" : "Flag"} ${label}`
        : `${mark?.flagged ? "Flagged" : "Flag for later"}: ${label}`}
      aria-pressed={mark?.flagged ?? false} onClick={() => void toggle("flagged")}>
      <Bookmark size={18} fill={mark?.flagged ? "currentColor" : "none"} aria-hidden="true" />
      {!compact && (mark?.flagged ? "Flagged" : "Flag for later")}
    </Button>
    {error && <StudyAlert variant="error">{error}</StudyAlert>}
  </div>;
}

/** With `onPractice`, characters open practice in place instead of navigating to the writing page. */
export function CharacterPracticeLinks({ word, sourceId, returnTo, onPractice }: { word: string; sourceId?: string; returnTo?: string; onPractice?: (character: string) => void }) {
  const id = useId();
  const chars = characters(word);
  const writing = useWritingProgress(chars);
  const { progress } = writing;
  return <>{writing.error && <StudyAlert variant="error">{writing.error}<Button variant="secondary" onClick={writing.retry}>Retry writing status</Button></StudyAlert>}
  <div className="chips writing-character-links">{chars.map((character) => {
    const status = progress[character] ?? "neutral";
    if (onPractice) return <Button variant="outline" className="character-chip study-state" data-state={status} key={character}
      aria-label={`Practice writing ${character}`} aria-describedby={`${id}-${character}-status`} title={`${character} · ${writingLabels[status]}`}
      onClick={() => onPractice(character)}>
      <span lang="zh-Hans">{character}</span>
      <span id={`${id}-${character}-status`} className="sr-only">{writingLabels[status]}</span>
      {status !== "neutral" && <Check size={14} aria-hidden="true" />}
    </Button>;
    return <Button asChild variant="outline" className="character-chip study-state" data-state={status} key={character}>
      <Link prefetch={false} href={writingHref(character, { sourceId, returnTo })}
        aria-label={`Practice writing ${character}`} aria-describedby={`${id}-${character}-status`} title={`${character} · ${writingLabels[status]}`}>
        <span lang="zh-Hans">{character}</span>
        <span id={`${id}-${character}-status`} className="sr-only">{writingLabels[status]}</span>
        {status !== "neutral" && <Check size={14} aria-hidden="true" />}
      </Link>
    </Button>;
  })}</div></>;
}
