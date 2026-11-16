"use client";
import { expressUrl } from "@/lib/express/routes";
import type { BrowsePage, ExpressEnvelope, ExpressOverview } from "@/lib/express/types";
import type { QueueWord } from "./auto-queue";
import { json } from "./words.client";

type TopicList = ExpressEnvelope<{ topics: { id: string }[] }>;
type TopicPage = ExpressEnvelope<BrowsePage>;

async function topicEntries(course: string, topic: string) {
  const entries: BrowsePage["entries"] = [];
  let after: string | null = null;
  do {
    const params = new URLSearchParams({ limit: "100" });
    if (after) params.set("after", after);
    const page: TopicPage = await json<TopicPage>(expressUrl({ kind: "topicEntries", course, topic }, params));
    entries.push(...page.data.entries);
    after = page.data.next_cursor;
  } while (after);
  return entries;
}

/** The sentences of published HSK topics the learner marked studied, as queue
 * candidates carrying the source's own pinyin and English. A topic that cannot
 * be read is skipped; the rest still queue. */
export async function studiedTopicSentences(
  courses: ExpressOverview["courses"],
  studiedIds: ReadonlySet<string>,
): Promise<QueueWord[]> {
  if (!studiedIds.size) return [];
  const found = new Map<string, QueueWord>();
  for (const course of courses.filter((entry) => entry.status === "published")) {
    let topics: TopicList["data"]["topics"];
    try {
      topics = (await json<TopicList>(expressUrl({ kind: "courseTopics", course: course.id }))).data.topics;
    } catch {
      continue;
    }
    const pages = await Promise.all(topics.map((topic) => topicEntries(course.id, topic.id).catch(() => [])));
    for (const entry of pages.flat()) {
      const id = entry.locator.itemId;
      if (entry.locator.kind !== "sentence" || !studiedIds.has(id) || found.has(id)) continue;
      const hanzi = typeof entry.record.hanzi === "string" ? entry.record.hanzi : "";
      if (!hanzi) continue;
      const pinyin = typeof entry.record.pinyin === "string" ? entry.record.pinyin : undefined;
      const english = entry.english.text ?? undefined;
      found.set(id, {
        id,
        hanzi,
        pinyin,
        meaning: english && entry.english.provenance === "learning_aid" ? `${english} (learning aid)` : english,
        lessonNumber: entry.locator.lessonNumber,
        kind: "sentence",
      });
    }
  }
  return [...found.values()];
}
