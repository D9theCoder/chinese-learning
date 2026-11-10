"use client";
import { VocabularyList } from "@/components/source/VocabularyList";
import { WordListCard } from "@/components/source/WordListCard";
import { useStudyMarks } from "@/lib/progress/study-marks";
import { useWritingProgress } from "@/lib/progress/writing";
import { characters, text } from "@/lib/corpus/content";
import type { LearningEntry } from "@/lib/express/types";

/** Chapter word list, grouped by the source section the words came from. */
export function WordGroups({
  entries,
  revision,
  returnTo,
}: {
  entries: LearningEntry[];
  revision: string;
  returnTo: string;
}) {
  const writing = useWritingProgress(entries.flatMap((entry) => characters(text(entry.record.hanzi) ?? "")));
  const study = useStudyMarks(entries.map((entry) => entry.locator.itemId));
  const groups = entries.reduce<{ id: string; title: string; entries: LearningEntry[] }[]>(
    (groups, entry) => {
      let group = groups[groups.length - 1];
      if (!group || group.id !== entry.locator.sectionId) {
        group = { id: entry.locator.sectionId, title: entry.group, entries: [] };
        groups.push(group);
      }
      group.entries.push(entry);
      return groups;
    },
    [],
  );
  return (
    <>
      {groups.map((group) => (
        <section className="express-word-group" key={group.id}>
          <h2>{group.title}</h2>
          <WordListCard>
            <VocabularyList
              pronunciation
              progressSnapshot={{ writing, study }}
              entries={group.entries.map((entry) => ({
                ...entry.record,
                source: entry.source,
                verification: entry.verification,
              }))}
              revision={revision}
              returnTo={returnTo}
              sourceLinks={Object.fromEntries(
                group.entries
                  .filter((entry) => entry.sourceHref)
                  .map((entry) => [entry.locator.itemId, entry.sourceHref!]),
              )}
            />
          </WordListCard>
        </section>
      ))}
    </>
  );
}
