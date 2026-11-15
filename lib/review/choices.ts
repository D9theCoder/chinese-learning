import type { ReviewCard } from "@/lib/storage/db.client";

export function isGrammarCard(card: Pick<ReviewCard, "id">) {
  return card.id.startsWith("grammar:");
}

export function isSentenceCard(card: Pick<ReviewCard, "id">) {
  return card.id.startsWith("sentence:");
}

/** The meaning line of a recognition card's back (pinyin, when printed, comes first for vocabulary). */
export function cardMeaning(card: Pick<ReviewCard, "back"> & Partial<Pick<ReviewCard, "id">>) {
  const lines = card.back.split("\n").map((line) => line.trim()).filter(Boolean);
  if (card.id && isGrammarCard({ id: card.id })) return lines.length > 0 ? lines.join(" ") : null;
  return lines.length > 1 ? lines.slice(1).join(" ") : null;
}

function hash(text: string) {
  let value = 2166136261;
  for (const character of text) value = Math.imul(value ^ character.codePointAt(0)!, 16777619);
  return value >>> 0;
}

/** Four meanings to choose from before the answer is shown: the card's own and
 * three taken from other enrolled cards of the same kind (vocab, grammar or sentence).
 * The order depends only on the card and how often it has been reviewed, so a
 * card reshuffles between reviews but not while it is on screen. Null when the
 * deck cannot supply three other meanings of the same kind. */
export function meaningChoices(card: ReviewCard, cards: readonly ReviewCard[]) {
  const answer = card.kind === "recognition" ? cardMeaning(card) : null;
  if (!answer) return null;
  const group = (other: Pick<ReviewCard, "id">) => (isGrammarCard(other) ? "grammar" : isSentenceCard(other) ? "sentence" : "vocab");
  const kindOfCard = group(card);
  const seed = `${card.id}:${card.card.reps}`;
  const others = [
    ...new Set(
      cards
        .filter((other) => other.id !== card.id && other.kind === card.kind && group(other) === kindOfCard)
        .map(cardMeaning),
    ),
  ]
    .filter((meaning): meaning is string => Boolean(meaning) && meaning !== answer)
    .sort((a, b) => hash(seed + a) - hash(seed + b))
    .slice(0, 3);
  if (others.length < 3) return null;
  return { answer, options: [answer, ...others].sort((a, b) => hash(b + seed) - hash(a + seed)) };
}
