export type FlaggedEntry = {
  id: string;
  kind: "words" | "grammar" | "sentences" | "sections" | "characters" | "unavailable";
  title: string;
  pinyin?: string;
  meaning?: string;
  href?: string;
  /** The lesson the record is printed in. */
  lessonId?: string;
};

export const flagGroups: { kind: FlaggedEntry["kind"]; label: string }[] = [
  { kind: "words", label: "Words" }, { kind: "grammar", label: "Grammar" },
  { kind: "sentences", label: "Sentences" }, { kind: "sections", label: "Sections" },
  { kind: "characters", label: "Characters" }, { kind: "unavailable", label: "Unavailable source items" },
];
