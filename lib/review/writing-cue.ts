import { object, text, type SourceObject, isHanzi } from "@/lib/corpus/content";

export function writingCue(record: SourceObject, character: string) {
  const word = text(record.hanzi);
  const pinyin = text(record.pinyin);
  const meaning = text(object(record.definitions).en);
  const hanzi = Array.from(word ?? "").filter(isHanzi);
  const index = hanzi.indexOf(character);
  if (index < 0 || !pinyin || !meaning || pinyin.includes(character) || meaning.includes(character)) return null;
  return { pinyin, meaning, position: index + 1, length: hanzi.length };
}
