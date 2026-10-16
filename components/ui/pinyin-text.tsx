import type { ReactNode } from "react";

/**
 * Tone cues for printed pinyin. Renders the source string verbatim: the only
 * added markup is `data-tone="1..4"` spans around graphemes that already carry
 * a tone mark (precomposed or combining). Letters, whitespace, punctuation,
 * ü, and unmarked (neutral) syllables stay exactly as written; no tones are
 * invented and text is never normalized for output.
 */

const TONE_MARK_TO_TONE = {
  "\u0304": 1, // macron — first tone
  "\u0301": 2, // acute — second tone
  "\u030C": 3, // caron — third tone
  "\u0300": 4, // grave — fourth tone
} as const;

type Tone = 1 | 2 | 3 | 4;

type Fragment = { text: string; tone?: Tone };

function toneOfMarked(marked: string): Tone | undefined {
  const decomposed = marked.normalize("NFD");
  if (decomposed.length < 2) return undefined;
  // Pinyin vowels and the syllabic nasals m/n can carry a tone mark.
  const base = decomposed.replace(/\p{M}/gu, "");
  if (base.length !== 1 || !/^[aeioumn]$/iu.test(base)) return undefined;
  let tone: Tone | undefined;
  for (const mark of decomposed.slice(1)) {
    const candidate = TONE_MARK_TO_TONE[mark as keyof typeof TONE_MARK_TO_TONE];
    if (candidate) {
      // Two tone marks on one grapheme are ambiguous; leave it unmarked.
      if (tone) return undefined;
      tone = candidate;
    }
  }
  return tone;
}

/** Split into plain runs and tone-marked graphemes, or null when nothing is marked. */
function toneFragments(value: string): Fragment[] | null {
  let hasTone = false;
  const fragments: Fragment[] = [];
  let plain = "";
  const flush = () => {
    if (plain) {
      fragments.push({ text: plain });
      plain = "";
    }
  };
  const units = [...value];
  for (let index = 0; index < units.length; index++) {
    const char = units[index]!;
    if (char >= "\u0300" && char <= "\u036F") {
      // Combining mark with no base to attach to stays verbatim.
      plain += char;
      continue;
    }
    // Group the base with its combining marks so multi-mark graphemes
    // (precomposed or decomposed) classify as one unit; ambiguous stacks
    // of two tone marks fall back to plain text.
    let grapheme = char;
    while (
      index + 1 < units.length &&
      units[index + 1]! >= "\u0300" &&
      units[index + 1]! <= "\u036F"
    ) {
      grapheme += units[++index]!;
    }
    const tone = toneOfMarked(grapheme);
    if (tone) {
      flush();
      fragments.push({ text: grapheme, tone });
      hasTone = true;
    } else {
      plain += grapheme;
    }
  }
  flush();
  return hasTone ? fragments : null;
}

export function PinyinText({ children }: { children: string | undefined }) {
  const fragments = children === undefined ? null : toneFragments(children);
  if (!fragments) return <>{children}</>;
  const rendered: ReactNode[] = [];
  fragments.forEach((fragment, index) => {
    if (fragment.tone) {
      rendered.push(
        <span key={index} data-tone={fragment.tone}>
          {fragment.text}
        </span>,
      );
    } else {
      rendered.push(fragment.text);
    }
  });
  return <>{rendered}</>;
}
