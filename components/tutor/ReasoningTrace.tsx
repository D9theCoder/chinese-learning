"use client";
import { useEffect, useRef, useState } from "react";
import { BrainIcon, ChevronDownIcon } from "@/components/icons";
import { useT } from "@/lib/i18n/LanguageProvider";
import { visibleReasoning, type ReasoningTrace as Trace } from "@/lib/tutor/store.client";

/** Shows the model's raw reasoning when the provider exposes it, otherwise
 * the provider's reasoning summary. Open while the model is still thinking;
 * folds away once the answer starts unless the learner opened it. Providers
 * may reason without sharing any text; the trace then says so. */
export function ReasoningTrace({
  trace,
  thinking,
  seconds,
  tokens,
}: {
  trace?: Trace;
  thinking: boolean;
  seconds?: number;
  tokens?: number;
}) {
  const t = useT();
  const view = visibleReasoning(trace);
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const open = userOpen ?? thinking;
  useEffect(() => {
    if (open && thinking && body.current) body.current.scrollTop = body.current.scrollHeight;
  }, [open, thinking, view?.text]);
  if (!view && !thinking && !(trace && tokens)) return null;
  const kindLabel = view?.kind === "raw" ? t("Raw reasoning") : t("Reasoning summary");
  const status = thinking
    ? t("Thinking…")
    : seconds !== undefined && seconds >= 1
      ? t("Thought for {seconds}s", { seconds: Math.round(seconds) })
      : t("Reasoning");
  return (
    <details
      className="tutor-reasoning group mb-2.5 rounded-(--radius-control) border border-border bg-background"
      open={open}
      data-thinking={thinking || undefined}
      onToggle={(event) => {
        const next = (event.currentTarget as HTMLDetailsElement).open;
        if (next !== open) setUserOpen(next);
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 text-(length:--type-label) font-semibold text-muted-foreground">
        <BrainIcon aria-hidden="true" className="tutor-reasoning-icon size-4 flex-none" />
        <span>{status}</span>
        {view ? (
          <span className="rounded-(--radius-control) bg-muted px-1.5 py-0.5 text-(length:--type-micro) font-semibold text-muted-foreground">
            {kindLabel}
          </span>
        ) : null}
        <ChevronDownIcon aria-hidden="true" className="ml-auto size-4 flex-none transition-transform duration-(--motion-feedback) group-open:rotate-180" />
      </summary>
      <div
        ref={body}
        className="tutor-reasoning-body max-h-56 overflow-y-auto border-t border-border px-3 py-2.5 text-(length:--type-label) leading-relaxed whitespace-pre-wrap text-muted-foreground"
        tabIndex={0}
        aria-label={kindLabel}
      >
        {view?.text ||
          (thinking
            ? t("Waiting for the model's reasoning…")
            : t("The model reasoned for {count} tokens, but the provider did not share a summary.", { count: tokens ?? 0 }))}
      </div>
    </details>
  );
}
