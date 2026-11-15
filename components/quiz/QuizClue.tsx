"use client";
import { useEffect, useState } from "react";
import { GeChan } from "@/components/express/GeChan";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { isBossRound, type QuizGameState } from "@/lib/quiz/game";
import type { QuizConfig, QuizQuestion } from "@/lib/quiz/types";
import { useAppPreferences } from "@/lib/storage/preferences";

/** Linger this long on a question before Ge-chan offers a clue. */
const dwellMs = 12000;
/** The stakes are higher on the last lantern and in a boss round, so she comes sooner. */
const highStakesDwellMs = 6000;

/** The clue Ge-chan can give: how the source prints the pinyin of the Hanzi
 * the question asks about. Only for Choose the meaning on Easy and Medium, only
 * when the prompt is that word and the choices are meanings (so the clue never
 * names the answer), and only when the question does not already show or play
 * the pinyin. */
export function clueFor(config: Pick<QuizConfig, "mode" | "difficulty">, question: QuizQuestion | null) {
  if (!question || question.kind !== "choice" || config.mode !== "choice" || config.difficulty === "hard") return null;
  if (question.audio || question.promptPinyin) return null;
  const word = question.words[0];
  if (question.choiceLang !== "en" || !word?.pinyin || question.promptZh !== word.hanzi) return null;
  return { pinyin: word.pinyin };
}

/**
 * Ge-chan offers a clue when the learner lingers on a question, and sooner when
 * the stakes are high. The clue is optional and never changes the score.
 * Closing her for one question keeps her away until the next.
 */
export function QuizClue({
  config,
  question,
  state,
  questionKey,
}: {
  config: QuizConfig;
  question: QuizQuestion | null;
  state: QuizGameState;
  questionKey: string;
}) {
  const t = useT();
  const preferences = useAppPreferences();
  const clue = clueFor(config, question);
  const highStakes = state.lives <= 1 || isBossRound(state);
  const [shownFor, setShownFor] = useState("");
  const [closedFor, setClosedFor] = useState("");
  const [revealed, setRevealed] = useState(false);
  const live = Boolean(clue) && preferences?.funFact === true && state.phase === "question" && closedFor !== questionKey;
  useEffect(() => {
    if (!live) return;
    const timer = setTimeout(() => {
      setRevealed(false);
      setShownFor(questionKey);
    }, highStakes ? highStakesDwellMs : dwellMs);
    return () => clearTimeout(timer);
  }, [live, questionKey, highStakes]);
  if (!live || !clue || shownFor !== questionKey) return null;
  return (
    <GeChan
      key={questionKey}
      eyebrow="Clue"
      title={highStakes ? t("Stuck? Take a clue before you lose a lantern.") : t("Stuck? Ge-chan has a clue.")}
      label={t("Clue from Ge-chan")}
      announcement={t("Ge-chan has a clue for this question.")}
      visibleMs={30000}
      action={
        revealed ? (
          <p className="m-0 text-(length:--type-label)">
            <span className="pinyin"><PinyinText>{clue.pinyin}</PinyinText></span>
          </p>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setRevealed(true)}>
            <T>Show the pinyin</T>
          </Button>
        )
      }
      onLeave={() => {
        setClosedFor(questionKey);
        setShownFor("");
      }}
    />
  );
}
