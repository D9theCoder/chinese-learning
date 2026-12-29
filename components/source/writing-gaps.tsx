import { Fragment, type ReactNode } from "react";

/** Printed blanks (runs of underscores) become a ruled writing gap; the characters stay in the source. */
export function withGaps(value: string, gapLabel: string): ReactNode {
  const parts = value.split(/(_{2,})/u);
  if (parts.length === 1) return value;
  return parts.map((part, index) =>
    /^_{2,}$/u.test(part) ? <span key={index} className="writing-gap" role="img" aria-label={gapLabel} /> : <Fragment key={index}>{part}</Fragment>,
  );
}
