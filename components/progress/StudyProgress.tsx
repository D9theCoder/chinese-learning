"use client";
import { Seal } from "@/components/ui/seal";
import Link from "next/link";

import { useId, useState } from "react";
import { BookmarkIcon, CheckIcon, CircleCheckIcon, CircleDashedIcon, CircleIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StudyAlert } from "@/components/ui/study-alert";
import { characters } from "@/lib/corpus/content";
import { useWritingProgress, type WritingStatus } from "@/lib/progress/writing";
import { toggleStudyMark, type StudyMarkState } from "@/lib/progress/study-marks";
import { writingHref } from "@/lib/navigation/return-context";
import { cn } from "cn";
import { studyState } from "@/components/ui/study-state";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";

const characterChipStudyStateClass =
  "border border-border bg-(color:--state-background) aria-[pressed=true]:bg-accent aria-[pressed=true]:border-selected-border [--state-background:var(--muted)] [--state-foreground:var(--muted-foreground)] text-(color:--state-foreground) data-[state=perfect]:[--state-background:var(--success-background)] data-[state=perfect]:[--state-foreground:var(--success-text)] data-[state=practiced]:[--state-background:var(--warning-background)] data-[state=practiced]:[--state-foreground:var(--warning-text)] data-[state=neutral]:bg-card hover:bg-(color:--state-background) [transition:background-color_var(--motion-feedback)_var(--motion-ease-out),_border-color_var(--motion-feedback)_var(--motion-ease-out),_color_var(--motion-feedback)_var(--motion-ease-out),_opacity_var(--motion-feedback)_var(--motion-ease-out)] [transition-property:background-color,_border-color,_color,_opacity,_transform]";

const writingCueClass =
  "inline-flex items-center gap-1 text-(length:--type-label) font-semibold whitespace-nowrap";

const writingStatusClass =
  "inline-flex items-center gap-1.5 w-fit py-1 px-2 rounded-(--radius-control) text-(length:--type-micro) leading-[1.5] font-semibold";

export const writingLabels: Record<WritingStatus, string> = {
  neutral: "Writing not finished",
  practiced: "Written · with mistakes",
  perfect: "Written · no mistakes",
};

export function WritingBadge({ status }: { status: WritingStatus }) {
  const StatusIcon = status === "perfect" ? CircleCheckIcon : status === "practiced" ? CircleDashedIcon : CircleIcon;
  return (
    <Badge
      variant="secondary"
      className={cn(studyState(), writingStatusClass, "writing-status study-state")}
      data-state={status}
      style={{ borderWidth: 0, whiteSpace: "normal" }}
    >
      {status === "perfect" ? (
        <Seal data-size="sm" />
      ) : (
        <StatusIcon size={15} style={{ width: 15, height: 15 }} aria-hidden="true" />
      )}
      <T>{writingLabels[status]}</T>
    </Badge>
  );
}
/** Shared explanation of the same saved writing states used by every word list. */
export function WritingStatusKey() {
  return (
    <details className="writing-status-key">
      <summary><T>Writing status key</T></summary>
      <ul className="mt-2 mb-3.5 mx-0 source-list">
        <li>
          <WritingBadge status="neutral" />
        </li>
        <li>
          <WritingBadge status="practiced" />
        </li>
        <li>
          <WritingBadge status="perfect" />
        </li>
      </ul>
      <p className="small muted">
        <T>The latest completed attempt sets each character’s status. A word is finished when every distinct character is finished.</T>
      </p>
    </details>
  );
}

export function WritingCue({ status }: { status: WritingStatus }) {
  const StatusIcon = status === "perfect" ? CircleCheckIcon : status === "practiced" ? CircleDashedIcon : CircleIcon;
  if (status === "neutral") {
    return (
      <span className={cn(studyState({ surface: "bare" }), writingCueClass, "writing-cue study-state")} data-state={status}>
        <StatusIcon size={15} aria-hidden="true" />
        <span className="sr-only">{writingLabels.neutral}</span>
      </span>
    );
  }
  return (
    <span className={cn(studyState({ surface: "bare" }), writingCueClass, "writing-cue study-state")} data-state={status}>
      <StatusIcon size={15} aria-hidden="true" />
      <T>{writingLabels[status]}</T>
    </span>
  );
}

export function StudyActions({
  id,
  label,
  mark,
  allowStudied = false,
  compact = false,
  unavailable = false,
}: {
  id: string;
  label: string;
  mark?: StudyMarkState;
  allowStudied?: boolean;
  compact?: boolean;
  unavailable?: boolean;
}) {
  const t = useT();
  const [save, setSave] = useState<"idle" | "saving" | "failed">("idle");
  const busy = save === "saving";
  async function toggle(field: "flagged" | "studied") {
    setSave("saving");
    try {
      await toggleStudyMark(id, field);
      setSave("idle");
    } catch {
      setSave("failed");
    }
  }
  return (
    <div className="flex items-center flex-wrap gap-2 min-w-0 study-actions">
      {allowStudied && (
        <Button
          variant="secondary"
          aria-pressed={mark?.studied ?? false}
          disabled={busy || unavailable}
          className={mark?.studied ? cn(studyState(), "study-state") : undefined}
          data-state={mark?.studied ? "perfect" : undefined}
          onClick={() => void toggle("studied")}
        >
          <CheckIcon size={16} aria-hidden="true" />
          {mark?.studied ? t("Studied · undo") : t("Mark studied")}
        </Button>
      )}
      <Button
        variant="ghost"
        size={compact ? "icon" : "default"}
        disabled={busy || unavailable}
        className={mark?.flagged ? "bg-danger text-error-text study-flagged" : undefined}
        aria-label={
          compact
            ? `${mark?.flagged ? t("Unflag") : t("Flag")} ${label}`
            : `${mark?.flagged ? t("Flagged") : t("Flag for later")}: ${label}`
        }
        aria-pressed={mark?.flagged ?? false}
        onClick={() => void toggle("flagged")}
      >
        <BookmarkIcon size={18} fill={mark?.flagged ? "currentColor" : "none"} aria-hidden="true" />
        {!compact && (mark?.flagged ? t("Flagged") : t("Flag for later"))}
      </Button>
      {save === "failed" && <StudyAlert variant="error">{t("Could not save. Check browser storage and retry.")}</StudyAlert>}
    </div>
  );
}

/** With `onPractice`, characters open practice in place instead of navigating to the writing page. */
export function CharacterPracticeLinks({
  word,
  sourceId,
  returnTo,
  onPractice,
}: {
  word: string;
  sourceId?: string;
  returnTo?: string;
  onPractice?: (character: string) => void;
}) {
  const t = useT();
  const id = useId();
  const chars = characters(word);
  const writing = useWritingProgress(chars);
  const { progress } = writing;
  return (
    <>
      {writing.error && (
        <StudyAlert variant="error">
          {t(writing.error)}
          <Button variant="secondary" onClick={writing.retry}>
            <T>Retry writing status</T>
          </Button>
        </StudyAlert>
      )}
      <div className="flex flex-wrap gap-2 my-3 mx-0 mt-3 chips writing-character-links">
        {chars.map((character) => {
          const status = progress[character] ?? "neutral";
          if (onPractice)
            return (
              <Button
                variant="outline"
                className={cn(characterChipStudyStateClass, "character-chip study-state")}
                data-state={status}
                key={character}
                aria-label={t("Practice writing {character}", { character })}
                aria-describedby={`${id}-${character}-status`}
                title={`${character} · ${t(writingLabels[status])}`}
                onClick={() => onPractice(character)}
              >
                <span lang="zh-Hans">{character}</span>
                <span id={`${id}-${character}-status`} className="sr-only">
                  <T>{writingLabels[status]}</T>
                </span>
                {status !== "neutral" && <CheckIcon size={14} aria-hidden="true" />}
              </Button>
            );
          return (
            <Button
              asChild
              variant="outline"
              className={cn(characterChipStudyStateClass, "character-chip study-state")}
              data-state={status}
              key={character}
            >
              <Link
                prefetch={false}
                href={writingHref(character, { sourceId, returnTo })}
                aria-label={t("Practice writing {character}", { character })}
                aria-describedby={`${id}-${character}-status`}
                title={`${character} · ${t(writingLabels[status])}`}
              >
                <span lang="zh-Hans">{character}</span>
                <span id={`${id}-${character}-status`} className="sr-only">
                  <T>{writingLabels[status]}</T>
                </span>
                {status !== "neutral" && <CheckIcon size={14} aria-hidden="true" />}
              </Link>
            </Button>
          );
        })}
      </div>
    </>
  );
}
