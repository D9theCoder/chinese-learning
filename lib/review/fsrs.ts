import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  FSRSVersion,
  Rating,
  type Grade,
} from "ts-fsrs";
import { db, type ReviewCard, type ReviewSession } from "@/lib/storage/db.client";
import { UserFacingError } from "@/lib/errors";
import { writingCardId } from "@/lib/review/auto-queue";

export const scheduler = fsrs(generatorParameters({ enable_fuzz: false }));
type VocabularySource = { id: string; hanzi: string; pinyin?: string; meaning?: string };
export type GrammarSource = { id: string; topicZh: string; explanationEn?: string };
export type SentenceSource = { id: string; hanzi: string; pinyin?: string; english?: string };

/** Enrolls one entry. Resolves false when it was already enrolled. */
export async function enrollVocabulary(source: VocabularySource, corpusRevision: string) {
  return (await enrollVocabularyBatch([source], corpusRevision)).length > 0;
}

/** Enrolls several entries in one explicit action; entries already enrolled are left untouched. */
export async function enrollVocabularyBatch(sources: readonly VocabularySource[], corpusRevision: string) {
  return db.transaction("rw", db.reviewCards, async () => {
    const added: string[] = [];
    const now = new Date();
    for (const source of sources) {
      const id = `vocab:${source.id}:recognition`;
      if (await db.reviewCards.get(id)) continue;
      const card = createEmptyCard(now);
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
        updatedAt: now.toISOString(),
      });
      added.push(id);
    }
    return added;
  });
}

/** Enrolls studied sentences as recognition cards: the sentence in front, its
 * printed pinyin then its English behind. Sentences already enrolled are left untouched. */
export async function enrollSentenceBatch(sources: readonly SentenceSource[], corpusRevision: string) {
  return db.transaction("rw", db.reviewCards, async () => {
    const added: string[] = [];
    const now = new Date();
    for (const source of sources) {
      const id = `sentence:${source.id}:recognition`;
      if (await db.reviewCards.get(id)) continue;
      const card = createEmptyCard(now);
      await db.reviewCards.add({
        id,
        sourceItemId: source.id,
        kind: "recognition",
        front: source.hanzi,
        back: [source.pinyin, source.english].filter(Boolean).join("\n"),
        corpusRevision,
        card,
        due: card.due.getTime(),
        algorithmVersion: FSRSVersion,
        updatedAt: now.toISOString(),
      });
      added.push(id);
    }
    return added;
  });
}

/** Enrolls one grammar point. Resolves false when it was already enrolled. */
export async function enrollGrammar(source: GrammarSource, corpusRevision: string) {
  return (await enrollGrammarBatch([source], corpusRevision)).length > 0;
}

/** Enrolls grammar points as recognition cards; entries already enrolled are left untouched. */
export async function enrollGrammarBatch(sources: readonly GrammarSource[], corpusRevision: string) {
  return db.transaction("rw", db.reviewCards, async () => {
    const added: string[] = [];
    const now = new Date();
    for (const source of sources) {
      const id = `grammar:${source.id}:recognition`;
      if (await db.reviewCards.get(id)) continue;
      const card = createEmptyCard(now);
      await db.reviewCards.add({
        id,
        sourceItemId: source.id,
        kind: "recognition",
        front: source.topicZh,
        back: source.explanationEn?.trim() ?? "",
        corpusRevision,
        card,
        due: card.due.getTime(),
        algorithmVersion: FSRSVersion,
        updatedAt: now.toISOString(),
      });
      added.push(id);
    }
    return added;
  });
}

/** Takes back a batch enrollment, removing only cards that were never rated. */
export async function withdrawUnrated(ids: readonly string[]) {
  return db.transaction("rw", db.reviewCards, async () => {
    let removed = 0;
    for (const id of ids) {
      const record = await db.reviewCards.get(id);
      if (record && record.card.reps === 0) {
        await db.reviewCards.delete(id);
        removed++;
      }
    }
    return removed;
  });
}

export async function rateCard(id: string, rating: Grade, session?: ReviewSession, expectedCard?: ReviewCard, expectedSession?: ReviewSession | null) {
  if (![Rating.Again, Rating.Hard, Rating.Good, Rating.Easy].includes(rating))
    throw new Error("Choose a valid review rating");
  return db.transaction("rw", db.reviewCards, db.reviewLogs, db.reviewSessions, async () => {
    const record = await db.reviewCards.get(id);
    if (!record) throw new Error("Review card was removed");
    if (record.suspended) throw new UserFacingError("This card is paused. Resume it before rating.");
    if (expectedCard && cardIdentity(record) !== cardIdentity(expectedCard)) throw new UserFacingError("This card changed in another tab. Reload and retry.");
    if (session) {
      const storedSession = await db.reviewSessions.get("current");
      const expected = session.updatedAt ? session : expectedSession;
      if (JSON.stringify(storedSession ?? null) !== JSON.stringify(expected ?? null))
        throw new UserFacingError("The review session changed in another tab. Reload and retry.");
    }
    const latest = await db.reviewLogs.orderBy("reviewedAt").last();
    const now = new Date(Math.max(Date.now(), latest ? Date.parse(latest.reviewedAt) + 1 : 0));
    const next = scheduler.next(record.card, now, rating);
    const nextCard = {
      ...record,
      card: next.card,
      due: next.card.due.getTime(),
      algorithmVersion: FSRSVersion,
      updatedAt: now.toISOString(),
    };
    await db.reviewCards.put(nextCard);
    await db.reviewLogs.add({
      id: crypto.randomUUID(),
      cardId: id,
      rating,
      reviewedAt: now.toISOString(),
      log: next.log,
      algorithmVersion: FSRSVersion,
      previousCard: record,
      nextCard,
    });
    if (session) {
      if (!session.cardIds.includes(id) || session.completedIds.includes(id)) throw new UserFacingError("The review session changed. Reload and retry.");
      await db.reviewSessions.put({ ...session, completedIds: [...session.completedIds, id], updatedAt: now.toISOString() });
    }
    return now.getTime();
  });
}

export async function enrollWriting(
  character: string,
  sourceItemId: string,
  corpusRevision: string,
) {
  const id = writingCardId(character);
  return db.transaction("rw", db.reviewCards, async () => {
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
      updatedAt: new Date().toISOString(),
    });
    return true;
  });
}

function cardIdentity(card: ReviewCard) {
  return JSON.stringify([card.id, card.sourceItemId, card.kind, card.front, card.back, card.corpusRevision, card.suspended ?? false, card.updatedAt, card.due, card.algorithmVersion,
    card.card.due, card.card.last_review, card.card.reps, card.card.lapses, card.card.state, card.card.stability, card.card.difficulty, card.card.elapsed_days, card.card.scheduled_days, card.card.learning_steps]);
}

/** Undo only the latest rating, and only while its scheduled card is unchanged. */
export async function undoLastRating() {
  return db.transaction("rw", db.reviewCards, db.reviewLogs, db.reviewSessions, async () => {
    const latest = await db.reviewLogs.orderBy("reviewedAt").last();
    if (!latest?.previousCard || !latest.nextCard) throw new UserFacingError("No rating can be undone.");
    const current = await db.reviewCards.get(latest.cardId);
    if (!current || cardIdentity(current) !== cardIdentity(latest.nextCard)) throw new UserFacingError("This card changed after its rating. Undo is unavailable.");
    await db.reviewCards.put(latest.previousCard);
    await db.reviewLogs.delete(latest.id);
    const session = await db.reviewSessions.get("current");
    if (session?.cardIds.includes(latest.cardId)) {
      await db.reviewSessions.put({ ...session, completedIds: session.completedIds.filter((id) => id !== latest.cardId), updatedAt: new Date().toISOString() });
    }
    return latest.cardId;
  });
}

export async function pauseCard(id: string, suspended: boolean) {
  if (!await db.reviewCards.update(id, { suspended, updatedAt: new Date().toISOString() })) throw new UserFacingError("This card changed or was removed. Reload and retry.");
}

export async function removeCard(id: string) {
  await db.reviewCards.delete(id);
}
