import { object, text, type SourceObject } from "@/lib/corpus/content";

export function writingCue(record: SourceObject, character: string) {
  const word = text(record.hanzi);
  const pinyin = text(record.pinyin);
  const meaning = text(object(record.definitions).en);
  const hanzi = Array.from(word ?? "").filter((value) => /^\p{Script=Han}$/u.test(value));
  const index = hanzi.indexOf(character);
  if (index < 0 || !pinyin || !meaning || pinyin.includes(character) || meaning.includes(character)) return null;
  return { pinyin, meaning, position: index + 1, length: hanzi.length };
}
