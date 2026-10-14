import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  FSRSVersion,
  Rating,
  type Grade,
} from "ts-fsrs";
import { db } from "@/lib/storage/db.client";

export const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));
export async function enrollVocabulary(
  source: { id: string; hanzi: string; pinyin?: string; meaning?: string },
  corpusRevision: string,
) {
  const id = `vocab:${source.id}:recognition`;
  if (await db.reviewCards.get(id)) return false;
  const card = createEmptyCard(new Date());
  await db.reviewCards.add({
    id,
    sourceItemId: source.id,
    kind: "recognition",
    front: source.hanzi,
    back: [source.pinyin, source.meaning].filter(Boolean).join("\n"),
    corpusRevision,
    card,
    due: card.due.getTime(),
    algorithmVersion: FSRSVersion,
  });
  return true;
}
export async function rateCard(id: string, rating: Grade) {
  if (![Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].includes(rating))
    throw new Error("Choose a valid review rating");
  return db.transaction("rw", db.reviewCards, db.reviewLogs, async () => {
    const record = await db.reviewCards.get(id);
    if (!record) throw new Error("Review card was removed");
    const now = new Date();
    const next = scheduler.next(record.card, now, rating);
    await db.reviewCards.put({
      ...record,
      card: next.card,
      due: next.card.due.getTime(),
      algorithmVersion: FSRSVersion,
    });
    await db.reviewLogs.add({
      id: crypto.randomUUID(),
      cardId: id,
      rating,
      reviewedAt: now.toISOString(),
      log: next.log,
      algorithmVersion: FSRSVersion,
    });
    return now.getTime();
  });
}

export async function enrollWriting(
  character: string,
  sourceItemId: string,
  corpusRevision: string,
) {
  const id = `character:${character.codePointAt(0)?.toString(16)}:writing`;
  if (await db.reviewCards.get(id)) return false;
  const card = createEmptyCard(new Date());
  await db.reviewCards.add({
    id,
    sourceItemId,
    kind: "writing",
    front: character,
    back: "Practice this character, then choose a rating based on your own recall.",
    corpusRevision,
    card,
    due: card.due.getTime(),
    algorithmVersion: FSRSVersion,
  });
  return true;
}
