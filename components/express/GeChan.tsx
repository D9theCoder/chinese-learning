"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";

export type GeChanLeave = "dismissed" | "timeout";

/**
 * Ge-chan carrying one paper note. It docks to the bottom edge, rises in, and
 * leaves by itself after `visibleMs` unless hovered, focused or opened. The
 * close button is always visible; Escape closes too. It announces itself once
 * through a polite live region and never takes focus.
 */
export function GeChan({
  eyebrow,
  title,
  hanzi,
  pinyin,
  body,
  action,
  attribution,
  label,
  announcement,
  visibleMs = 24000,
  onLeave,
}: {
  eyebrow: string;
  title: string;
  hanzi?: string;
  pinyin?: string;
  /** Revealed when the note is tapped open. */
  body?: ReactNode;
  /** Always-visible content under the title, such as a clue button. */
  action?: ReactNode;
  attribution?: string;
  label: string;
  announcement: string;
  visibleMs?: number;
  onLeave: (reason: GeChanLeave) => void;
}) {
  const t = useT();
  const bodyId = useId();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [held, setHeld] = useState(false);
  const leave = useRef(onLeave);
  useEffect(() => {
    leave.current = onLeave;
  });
  const finish = (reason: GeChanLeave) => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => leave.current(reason), 200);
  };
  const timeoutRef = useRef(finish);
  useEffect(() => {
    timeoutRef.current = finish;
  });
  useEffect(() => {
    if (open || held || leaving) return;
    const timer = setTimeout(() => timeoutRef.current("timeout"), visibleMs);
    return () => clearTimeout(timer);
  }, [open, held, leaving, visibleMs]);

  return (
    <>
      <p className="sr-only" role="status">{announcement}</p>
      <aside
        className="fun-fact-float"
        data-open={open || undefined}
        data-leaving={leaving || undefined}
        aria-label={label}
        onMouseEnter={() => setHeld(true)}
        onMouseLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.stopPropagation();
            finish("dismissed");
          }
        }}
      >
        <div className="fun-fact-bob">
          <BrandMark size={52} className="fun-fact-mascot" />
          <div className="fun-fact-note">
            {body ? (
              <Button
                variant="ghost"
                className="fun-fact-toggle"
                aria-expanded={open}
                aria-controls={bodyId}
                onClick={() => setOpen((value) => !value)}
              >
                <Heading eyebrow={eyebrow} attribution={attribution} title={title} hanzi={hanzi} pinyin={pinyin} />
              </Button>
            ) : (
              <div className="fun-fact-toggle grid justify-items-start gap-0.5 py-2.5 pr-11 pl-3">
                <Heading eyebrow={eyebrow} attribution={attribution} title={title} hanzi={hanzi} pinyin={pinyin} />
              </div>
            )}
            {open && body ? (
              <p id={bodyId} className="fun-fact-body">
                {body}
              </p>
            ) : null}
            {action ? <div className="fun-fact-action">{action}</div> : null}
            <Button
              variant="ghost"
              size="icon"
              className="fun-fact-close"
              aria-label={t("Dismiss Ge-chan")}
              onClick={() => finish("dismissed")}
            >
              <CloseIcon aria-hidden="true" />
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}

function Heading({
  eyebrow,
  attribution,
  title,
  hanzi,
  pinyin,
}: {
  eyebrow: string;
  attribution?: string;
  title: string;
  hanzi?: string;
  pinyin?: string;
}) {
  return (
    <>
      <span className="fun-fact-eyebrow">
        <T>{eyebrow}</T>
        {attribution ? <span className="bubble-attribution">{attribution}</span> : null}
      </span>
      <span className="fun-fact-title">{title}</span>
      {hanzi ? (
        <span className="fun-fact-hanzi">
          <span className="zh" lang="zh-Hans">{hanzi}</span>{" "}
          {pinyin ? (
            <span className="pinyin">
              <PinyinText>{pinyin}</PinyinText>
            </span>
          ) : null}
        </span>
      ) : null}
    </>
  );
}
