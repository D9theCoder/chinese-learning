"use client";
import { useCallback, useState } from "react";

/**
 * The text of a field whose value also lives in the address. The address follows
 * the typing a moment later, so a term this field wrote itself must not replace
 * the letters typed since; any other change of the address (Back, a link) does.
 */
export function useUrlDraft(urlTerm: string) {
  const [draft, setDraft] = useState(urlTerm);
  const [seen, setSeen] = useState(urlTerm);
  const [written, setWritten] = useState<readonly string[]>([]);
  if (seen !== urlTerm) {
    setSeen(urlTerm);
    const own = written.indexOf(urlTerm);
    setWritten(own === -1 ? [] : written.slice(own + 1));
    if (own === -1) setDraft(urlTerm);
  }
  /** Call with the term just before writing it to the address. */
  const willWrite = useCallback((term: string) => setWritten((terms) => [...terms, term]), []);
  return { draft, setDraft, willWrite };
}
