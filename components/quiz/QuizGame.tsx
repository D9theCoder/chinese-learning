"use client";
import Link from "next/link";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { StudyAlert } from "@/components/ui/study-alert";
import { DevicePronunciationProvider, usePronunciation } from "@/components/pronunciation/Pronunciation";
import { SpeakingStep, type SpeakingStepDeps } from "@/components/speech/SpeakingStep";
import { buildPinyinLexicon } from "@/lib/corpus/pinyin";
import {
  createGame,
  isTimed,
  currentQuestion,
  multiplier,
  questionWords,
  quizReducer,
  rewardEvery,
  splitChoices,
  type PowerUp,
  type QuizGameState,
} from "@/lib/quiz/game";
import { chapterLabel, modeLabels } from "@/lib/quiz/labels";
import type { QuizConfig, QuizDeck, QuizQuestion } from "@/lib/quiz/types";
import { cn } from "cn";
import { StudyEmpty } from "@/components/ui/StudyEmpty";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { MatchBoard, ScrambleBoard } from "./QuizBoards";
import { ChoiceGrid, FlashActions, QuestionCard, listenId } from "./QuizQuestion";
import { PowerUps } from "./QuizParts";
import { QuizClue } from "./QuizClue";
import { QuizFeedback, QuizHud } from "./QuizStage";
import { QuizResults } from "./QuizResults";
import { useQuizSession } from "./use-quiz-session";
import { usePrefersReducedMotion } from "./use-prefers-reduced-motion";
import { quizKeysClass, quizStageClass } from "./quiz-classes";

type Props = {
  config: QuizConfig;
  deck: QuizDeck;
  href: string;
  chapters: number[] | "all";
  all: boolean;
  speakingDeps?: SpeakingStepDeps;
};

export function QuizGame(props: Props) {
  return (
    <DevicePronunciationProvider scope={props.href}>
      <QuizRun key={props.href} {...props} />
    </DevicePronunciationProvider>
  );
}

function QuizRun({ config, deck, href, chapters, all, speakingDeps }: Props) {
  const t = useT();
  const chapterText = chapterLabel(config.chapters, all, t);
  const speech = usePronunciation();
  const reduced = usePrefersReducedMotion();
  const speakLexicon = useMemo(
    () => buildPinyinLexicon([...deck.questions, ...deck.reserve].flatMap(questionWords)),
    [deck],
  );
  const [state, dispatch] = useReducer(
    (current: QuizGameState, action: Parameters<typeof quizReducer>[1]) => quizReducer(current, action, deck),
    undefined,
    () => createGame(href, deck, config.lives, config.difficulty),
  );
  const [announcement, setAnnouncement] = useState("");
  const question = currentQuestion(state, deck);
  const startedAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const fuse = useRef<SVGSVGElement>(null);
  // Listen and pick starts its speed-bonus clock on the first play, not on arrival.
  const [heardKey, setHeardKey] = useState("");
  const { ready, storageError, best } = useQuizSession({ config, deck, href, state, dispatch });

  // Each question starts its speed-bonus clock and takes focus for screen readers.
  const questionKey = `${state.index}:${question?.id ?? ""}`;
  const listening = question?.kind === "choice" && Boolean(question.audio);
  const clockStarted = !listening || heardKey === questionKey;
  function playWord() {
    if (question?.kind !== "choice" || !question.audio || !speech) return;
    speech.speak(listenId(question), question.audio);
    if (heardKey !== questionKey && state.phase === "question") {
      setHeardKey(questionKey);
      startedAt.current = performance.now();
    }
  }
  useEffect(() => {
    if (!ready || state.phase !== "question") return;
    startedAt.current = performance.now();
    heading.current?.focus({ preventScroll: true });
    // Only the question change restarts the clock; phase changes do not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, questionKey]);
  useEffect(() => {
    if (state.phase === "finished") heading.current?.focus({ preventScroll: true });
    if (state.phase === "feedback") {
      fuse.current?.pauseAnimations?.();
      continueButton.current?.focus({ preventScroll: true });
    }
  }, [state.phase]);

  function answer(choice: number | null, correct: boolean) {
    if (state.phase !== "question" || !question) return;
    const elapsed = !isTimed(question) || !clockStarted ? null : performance.now() - startedAt.current;
    dispatch({ type: "answer", choice, correct, elapsedMs: elapsed });
    const streak = correct ? state.streak + 1 : 0;
    const shielded = !correct && state.shield;
    const lives = correct ? state.lives : shielded ? state.lives : state.lives - 1;
    setAnnouncement(
      correct
        ? t("Correct. Combo ×{multiplier}.", { multiplier: multiplier(streak) })
        : `${shielded ? t("Shield blocked the miss.") : t("Lantern lost. {lives} of {max} left.", { lives, max: state.maxLives })} ${solutionText(t, question)}`,
    );
  }
  function usePower(kind: PowerUp) {
    if (!question) return;
    if (kind === "split") {
      dispatch({ type: "split", hidden: splitChoices(question) });
      setAnnouncement(t("Two wrong answers removed."));
    } else if (kind === "shield") {
      dispatch({ type: "shield" });
      setAnnouncement(t("Shield raised. Your next miss costs no lantern."));
    } else {
      speech?.stop();
      dispatch({ type: "skip" });
      setAnnouncement(t("Question skipped. Here is a new one."));
    }
  }
  function next() {
    speech?.stop();
    dispatch({ type: "next" });
    setAnnouncement("");
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || !question) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      const onControl = Boolean(target?.closest("button, a, summary"));
      if (state.phase === "question" && (question.kind === "choice" || question.kind === "fill") && /^[1-4]$/.test(event.key)) {
        const choice = Number(event.key) - 1;
        const total = question.kind === "fill" ? question.options.length : question.choices.length;
        if (choice < total && !state.hidden.includes(choice)) {
          event.preventDefault();
          answer(choice, choice === question.answer);
        }
      } else if (state.phase === "question" && question.kind === "flash" && !onControl && event.key === " ") {
        event.preventDefault();
        dispatch({ type: "flip" });
      } else if (question.kind === "choice" && question.audio && !onControl && event.key === " ") {
        event.preventDefault();
        playWord();
      } else if (question.kind === "speak" && !onControl && event.key === " ") {
        event.preventDefault();
        speech?.speak(`quiz-speak:${question.id}`, question.word.hanzi);
      } else if (state.phase === "feedback" && !onControl && event.key === "Enter") {
        event.preventDefault();
        next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!deck.questions.length)
    return (
      <StudyEmpty>
        <h1><T>No questions in this selection</T></h1>
        <p>
          <T params={{ mode: modeLabels[config.mode] }} translate={["mode"]}>{"These chapters have no {mode} questions yet. Choose other chapters or another game."}</T>
        </p>
        <Button asChild>
          <Link href="/quiz"><T>Change quiz setup</T></Link>
        </Button>
      </StudyEmpty>
    );

  if (state.phase === "finished") {
    return (
      <QuizResults
        config={config}
        deck={deck}
        state={state}
        chapters={chapters}
        best={best}
        storageError={storageError}
        heading={heading}
      />
    );
  }

  if (!question || !ready)
    return (
      <div className={cn(quizStageClass, "quiz-stage")} aria-busy="true">
        <p className="m-auto text-(color:--quiz-on-night-muted)"><T>Lighting the lanterns…</T></p>
      </div>
    );

  const feedback = state.phase === "feedback" ? state.feedback : null;
  const level = multiplier(state.streak) as 1 | 2 | 3;
  const toReward = rewardEvery - (state.streak % rewardEvery);
  const timed = isTimed(question);
  return (
    <div className={cn(quizStageClass, "quiz-stage")} data-mode={config.mode} data-phase={state.phase}>
      <QuizHud
        config={config}
        chapterText={chapterText}
        state={state}
        feedback={feedback}
        level={level}
        toReward={toReward}
        questionKey={questionKey}
        timed={timed}
        listening={listening}
        clockStarted={clockStarted}
        reduced={reduced}
        fuse={fuse}
      />

      <QuestionCard
        key={questionKey}
        config={config}
        question={question}
        state={state}
        feedback={feedback}
        heading={heading}
        onFlip={() => dispatch({ type: "flip" })}
        onPlay={playWord}
      />

      {question.kind === "flash" ? (
        <FlashActions
          state={state}
          onFlip={() => dispatch({ type: "flip" })}
          onRate={(knew) => answer(null, knew)}
        />
      ) : question.kind === "match" ? (
        <MatchBoard
          key={questionKey}
          question={question}
          state={state}
          onMiss={(wordIds) => {
            dispatch({ type: "miss", wordIds });
            setAnnouncement(
              state.shield
                ? t("Not a pair. Shield blocked the miss.")
                : `${t("Not a pair.")} ${t("Lantern lost. {lives} of {max} left.", { lives: Math.max(0, state.lives - 1), max: state.maxLives })}`,
            );
          }}
          onMatch={(word) => setAnnouncement(t("Matched {hanzi}, {meaning}.", { hanzi: word.hanzi, meaning: word.meaning }))}
          onCleared={(flawless) => {
            dispatch({ type: "answer", choice: null, correct: flawless, elapsedMs: null, cleared: true });
            setAnnouncement(t("Board cleared. Combo ×{multiplier}.", { multiplier: multiplier(state.streak + 1) }));
          }}
        />
      ) : question.kind === "scramble" ? (
        <ScrambleBoard
          key={questionKey}
          question={question}
          state={state}
          onCheck={(correct) => answer(null, correct)}
        />
      ) : question.kind === "speak" ? (
        <SpeakingStep
          key={`speak:${questionKey}`}
          targetHanzi={question.word.hanzi}
          targetPinyin={question.word.pinyin}
          meaning={question.word.meaning}
          lexicon={speakLexicon}
          showPrompt={false}
          showSelfRating={false}
          locked={state.phase === "feedback"}
          className="quiz-paper"
          deps={speakingDeps}
          onResult={(outcome) => answer(null, outcome.passed)}
          onSkip={() => {
            speech?.stop();
            dispatch({ type: "skip-speaking" });
            setAnnouncement(t("Speaking skipped. No lantern lost."));
          }}
        />
      ) : (
        <ChoiceGrid
          question={question}
          state={state}
          onAnswer={(choice) => answer(choice, choice === question.answer)}
        />
      )}

      {feedback ? (
        <QuizFeedback
          question={question}
          state={state}
          feedback={feedback}
          continueButton={continueButton}
          onNext={next}
        />
      ) : null}

      <QuizClue config={config} question={question} state={state} questionKey={questionKey} />
      <PowerUps
        question={question}
        state={state}
        reserveLength={deck.reserve.length}
        onUse={usePower}
      />
      <p className={cn(quizKeysClass, "small")}>
        <T>{keysHint(config.mode)}</T>
      </p>
      {storageError ? <StudyAlert variant="error">{t(storageError)}</StudyAlert> : null}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}

function keysHint(mode: QuizConfig["mode"]) {
  if (mode === "listen" || mode === "tone") return "Keys: 1–4 answer · Space plays the word · Enter continues";
  if (mode === "speak") return "Tap Record to speak · Space plays the word · Enter continues";
  if (mode === "match" || mode === "scramble") return "Tab to a tile and press Enter or Space · Enter continues";
  return "Keys: 1–4 answer · Space turns a card · Enter continues";
}

function solutionText(t: ReturnType<typeof useT>, question: QuizQuestion) {
  if (question.kind === "flash" || question.kind === "speak")
    return `${question.word.hanzi}: ${question.word.pinyin}, ${question.word.meaning}.`;
  if (question.kind === "fill") return t("The answer is {answer}.", { answer: question.options[question.answer] });
  if (question.kind === "match")
    return t("The pairs are {pairs}.", { pairs: question.hanzi.map((word) => `${word.hanzi}, ${word.meaning}`).join("; ") });
  if (question.kind === "scramble") return t("The sentence is {sentence}", { sentence: question.sentence });
  return t("The answer is {answer}.", { answer: question.choices[question.answer] });
}
