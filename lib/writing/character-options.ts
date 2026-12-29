import { normalizePinyin } from "@/lib/corpus/content";
import type { CharacterSource } from "@/lib/corpus/repository";
import { lessonIdOf } from "@/lib/corpus/ids";

export type CharacterChoice = {
  character: string;
  sourceItemId?: string;
  revision?: string;
  sourceWord?: string;
  printedPinyin?: string;
  sources: CharacterSource[];
};

/** Match source words, keeping their actual pronunciation and meaning together. */
export function filterCharacterChoices(
  choices: readonly CharacterChoice[],
  query: string,
  lessonId: string | null,
): CharacterChoice[] {
  const term = query.normalize("NFC").trim().toLocaleLowerCase();
  const pinyinTerm = normalizePinyin(term).replace(/\s+/gu, "");
  return choices.flatMap((choice) => {
    if (!term && lessonId === null) return [choice];
    // A contextual writing-section character may have no vocabulary occurrence.
    if (!choice.sources.length && lessonId === null && choice.character.includes(term)) return [choice];
    const matches = choice.sources.filter((source) =>
      (lessonId === null || lessonIdOf(source.id) === lessonId) &&
      (!term || choice.character.includes(term) ||
        source.hanzi.includes(term) ||
        source.english?.toLocaleLowerCase().includes(term) ||
        (source.pinyin && normalizePinyin(source.pinyin).replace(/\s+/gu, "").includes(pinyinTerm))),
    );
    const source = matches.find((source) => source.id === choice.sourceItemId) ?? matches[0];
    if (!source) return [];
    return [{ ...choice, sourceItemId: source.id, sourceWord: source.hanzi, printedPinyin: source.pinyin }];
  });
}
