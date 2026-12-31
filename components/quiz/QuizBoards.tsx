import { useEffect, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import type { QuizGameState } from "@/lib/quiz/game";
import type { MatchQuestion, ScrambleQuestion, QuizWord } from "@/lib/quiz/types";
import { cn } from "cn";
import { quizScrambleRowClass, quizTileClass, quizTileColumnClass } from "./quiz-classes";

/** Pair Lanterns: pick a word, then its meaning. Each wrong link costs a lantern
 * at once; clearing the board scores like a question. */
export function MatchBoard({
  question,
  state,
  onMiss,
  onMatch,
  onCleared,
}: {
  question: MatchQuestion;
  state: QuizGameState;
  onMiss: (wordIds: string[]) => void;
  onMatch: (word: QuizWord) => void;
  onCleared: (flawless: boolean) => void;
}) {
  const t = useT();
  const [picked, setPicked] = useState<{ side: "hanzi" | "meaning"; id: string } | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const locked = state.phase !== "question";

  function choose(side: "hanzi" | "meaning", id: string) {
    if (locked || wrong.length || done.includes(id)) return;
    if (!picked || picked.side === side) {
      setPicked(picked?.side === side && picked.id === id ? null : { side, id });
      return;
    }
    const hanziId = side === "hanzi" ? id : picked.id;
    const meaningId = side === "meaning" ? id : picked.id;
    setPicked(null);
    if (hanziId === meaningId) {
      const next = [...done, hanziId];
      setDone(next);
      const word = question.hanzi.find((entry) => entry.id === hanziId);
      if (word) onMatch(word);
      if (next.length === question.hanzi.length) onCleared(misses === 0);
      return;
    }
    setMisses(misses + 1);
    setWrong([`hanzi:${hanziId}`, `meaning:${meaningId}`]);
    onMiss([hanziId, meaningId]);
    timer.current = setTimeout(() => setWrong([]), 650);
  }
  function tile(side: "hanzi" | "meaning", word: QuizWord) {
    const matched = done.includes(word.id);
    const isPicked = picked?.side === side && picked.id === word.id;
    const result = matched ? "correct" : wrong.includes(`${side}:${word.id}`) ? "wrong" : undefined;
    return (
      <Button
        key={word.id}
        variant="secondary"
        className={cn(quizTileClass, "quiz-choice")}
        data-result={result}
        data-picked={isPicked || undefined}
        aria-pressed={matched ? undefined : isPicked}
        disabled={locked || matched}
        onClick={() => choose(side, word.id)}
      >
        {side === "hanzi" ? (
          <span className="grid min-w-0">
            <span className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text" lang="zh-Hans">
              {word.hanzi}
            </span>
            {question.showPinyin || matched ? (
              <span className="pinyin small">
                <PinyinText>{word.pinyin}</PinyinText>
              </span>
            ) : null}
          </span>
        ) : (
          <span className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text">{word.meaning}</span>
        )}
        {matched ? <CheckIcon className="ml-auto" aria-label={t("Matched")} /> : null}
      </Button>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-2.5 quiz-match" data-phase={state.phase}>
      <div className={quizTileColumnClass} role="group" aria-label={t("Words")}>
        {question.hanzi.map((word) => tile("hanzi", word))}
      </div>
      <div className={quizTileColumnClass} role="group" aria-label={t("Meanings")}>
        {question.meanings.map((word) => tile("meaning", word))}
      </div>
    </div>
  );
}

/** Sentence Scramble: tap tiles into the answer row, tap one there to take it
 * back, then check. Extra tiles (and 50/50) belong to Medium and Hard. */
export function ScrambleBoard({
  question,
  state,
  onCheck,
}: {
  question: ScrambleQuestion;
  state: QuizGameState;
  onCheck: (correct: boolean) => void;
}) {
  const t = useT();
  const [placed, setPlaced] = useState<number[]>([]);
  const feedback = state.phase === "feedback" ? state.feedback : null;
  const needed = question.tiles.filter((tile) => !tile.decoy).length;
  const attempt = placed.map((index) => question.tiles[index].text).join("");
  const place = (index: number) => {
    if (!feedback && placed.length < needed) setPlaced([...placed, index]);
  };
  const remove = (index: number) => {
    if (!feedback) setPlaced(placed.filter((entry) => entry !== index));
  };
  return (
    <div className="grid gap-3 quiz-scramble" data-phase={state.phase}>
      <div className={quizScrambleRowClass} role="group" aria-label={t("Your sentence")}>
        {placed.map((tileIndex, position) => {
          const good = feedback ? question.answer.startsWith(placed.slice(0, position + 1).map((entry) => question.tiles[entry].text).join("")) : undefined;
          return (
            <Button
              key={tileIndex}
              variant="secondary"
              className={cn(quizTileClass, "min-h-12 quiz-choice")}
              data-result={good === undefined ? undefined : good ? "correct" : "wrong"}
              disabled={Boolean(feedback)}
              aria-label={t("{word}, position {position}. Tap to remove.", { word: question.tiles[tileIndex].text, position: position + 1 })}
              onClick={() => remove(tileIndex)}
            >
              <span className="quiz-choice-text" lang="zh-Hans">
                {question.tiles[tileIndex].text}
              </span>
            </Button>
          );
        })}
        {placed.length === 0 ? (
          <span className="small text-(color:--quiz-on-night-muted)"><T>Tap the words below, in order.</T></span>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label={t("Word tiles")}>
        {question.tiles.map((tile, index) => {
          if (placed.includes(index)) return null;
          const split = state.hidden.includes(index);
          return (
            <Button
              key={index}
              variant="secondary"
              className={cn(quizTileClass, "min-h-12 quiz-choice")}
              data-split={split || undefined}
              data-result={feedback && tile.decoy ? "idle" : undefined}
              disabled={Boolean(feedback) || split || placed.length >= needed}
              aria-hidden={split || undefined}
              tabIndex={split ? -1 : undefined}
              onClick={() => place(index)}
            >
              <span className="quiz-choice-text" lang="zh-Hans">
                {tile.text}
              </span>
            </Button>
          );
        })}
      </div>
      {feedback ? null : (
        <div className="grid gap-2.5 [grid-template-columns:1fr_2fr]">
          <Button variant="secondary" disabled={!placed.length} onClick={() => setPlaced([])}>
            <T>Clear</T>
          </Button>
          <Button className="quiz-primary" disabled={placed.length < needed} onClick={() => onCheck(attempt === question.answer)}>
            <T>Check sentence</T>
          </Button>
        </div>
      )}
    </div>
  );
}
