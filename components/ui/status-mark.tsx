import type { ComponentProps, ReactNode } from "react";
import { BookmarkIcon, WarningIcon } from "@/components/icons";
import { Seal } from "@/components/ui/seal";
import { cn } from "cn";

export type StatusMarkState = "progress" | "done" | "clean" | "flagged" | "partial";

/**
 * A copybook status mark beside plain words, replacing tinted status pills:
 * a half-filled practice cell (in progress), the cinnabar seal (done), the
 * seal with a gold pip (done cleanly), a filled bookmark (flagged) or the
 * warning glyph (partial content). Nothing done shows no mark at all (quiet
 * zeros), so callers render nothing for that state. The mark is decorative;
 * the words carry the state, so it never rests on colour or shape alone.
 */
export function StatusMark({
  state,
  children,
  className,
  ...props
}: ComponentProps<"span"> & { state: StatusMarkState; children?: ReactNode }) {
  return (
    <span data-slot="status-mark" data-state={state} className={cn("status-mark", className)} {...props}>
      <StatusGlyph state={state} />
      {children}
    </span>
  );
}

export function StatusGlyph({ state }: { state: StatusMarkState }) {
  switch (state) {
    case "progress":
      return <span className="status-mark-cell" aria-hidden="true" />;
    case "done":
      return <Seal data-size="sm" />;
    case "clean":
      return (
        <span className="inline-flex items-center" aria-hidden="true">
          <Seal data-size="sm" />
          <span className="status-mark-pip" />
        </span>
      );
    case "flagged":
      return <BookmarkIcon className="status-mark-flag" size={16} aria-hidden="true" />;
    case "partial":
      return <WarningIcon className="status-mark-warning" size={16} aria-hidden="true" />;
  }
}
