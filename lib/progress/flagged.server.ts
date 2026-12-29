import type { Language } from "@/lib/i18n";
import type { CorpusLibrary } from "@/lib/corpus/library";
import { findRecord, object, text } from "@/lib/corpus/content";
import type { FlaggedEntry } from "./flagged";
import { withoutHiddenContent } from "@/lib/lessons/hidden-sections";
import { lessonIdOf, lessonPath, lessonSourceHref } from "@/lib/corpus/ids";

export async function resolveFlags(library: CorpusLibrary, ids: readonly string[], locale: Language = "en"): Promise<FlaggedEntry[]> {
  const lessonIds = [...new Set(ids.flatMap((id) => lessonIdOf(id) ?? []))];
  const [lessons, words, grammar, sentences, characters] = await Promise.all([
    Promise.all(lessonIds.map(async (lessonId) => {
      const lesson = await library.getLesson(lessonId, locale);
      return lesson ? withoutHiddenContent(lesson, locale) : lesson;
    })),
    library.index("vocabulary", locale), library.index("grammar", locale), library.index("sentences", locale),
    ids.some((id) => id.startsWith("character:")) ? library.listCharacters(locale) : Promise.resolve([]),
  ]);
  const kinds = new Map<string, FlaggedEntry["kind"]>([
    ...words.map((entry) => [entry.id, "words"] as const),
    ...grammar.map((entry) => [entry.id, "grammar"] as const),
    ...sentences.map((entry) => [entry.id, "sentences"] as const),
  ]);
  return ids.map((id): FlaggedEntry => {
    if (id.startsWith("character:")) {
      const character = id.slice("character:".length);
      const source = characters.find((entry) => entry.character === character);
      return { id, kind: "characters", title: character, href: `/writing?character=${encodeURIComponent(character)}${source ? `&source=${source.id}` : ""}&return=%2Fexpress%2Fflagged` };
    }
    for (const lesson of lessons) {
      if (!lesson) continue;
      for (const section of lesson.sections) {
        const record = findRecord(section, id);
        if (!record) continue;
        return {
          id, kind: id === section.id ? "sections" : kinds.get(id) ?? "sections",
          title: text(record.hanzi) ?? text(record.topic_zh) ?? text(object(record.title).zh) ?? text(object(record.title).en) ?? id,
          pinyin: text(record.pinyin),
          meaning: text(object(record.definitions).en) ?? text(record.translation) ?? text(record.english) ?? text(record.topic_en) ?? text(object(record.title).en),
          href: id === section.id ? `${lessonPath(id)}?view=source#${id}` : lessonSourceHref(id),
          lessonId: lesson.id,
        };
      }
    }
    return { id, kind: "unavailable", title: id };
  });
}
