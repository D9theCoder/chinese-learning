/**
 * The source audit trail (canonical IDs, PDF and printed pages, extraction
 * method, printed audio-track numbers, "Source & verification") is a
 * developer tool. It renders outside production, or in a staging build with
 * `NEXT_PUBLIC_SHOW_PROVENANCE=true`. Availability that affects the learner
 * (partial content, a missing voice, upcoming material) is not provenance and
 * always shows. Both variables are inlined at build time.
 */
export const showProvenance =
  process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_SHOW_PROVENANCE === "true";
