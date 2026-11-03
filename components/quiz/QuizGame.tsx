"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useReducer, useRef, useState, type ReactNode } from "react";
import { Check, RotateCcw, Shield, SkipForward, Split, Square, Volume2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Empty } from "@/components/ui/empty";
import { StudyAlert } from "@/components/ui/study-alert";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Icon } from "@/components/layout/Icon";
import { DevicePronunciationProvider, PronunciationNotice, SoundButton, usePronunciation } from "@/components/express/Pronunciation";
import { BonusFuse, ComboFlame, FinishScene, Lantern, SealStamp } from "./QuizArt";
import { db } from "@/lib/storage/db.client";
import {
  createGame, currentQuestion, isResumable, multiplier, quizReducer, rewardEvery, splitChoices, summarize,
  type PowerUp, type QuizGameState, type Reward,
} from "@/lib/quiz/game";
import { quizHref } from "@/lib/quiz/deck";
import { modeLabels, newSeed } from "@/lib/quiz/labels";
import type { QuizConfig, QuizDeck, QuizQuestion, QuizWord } from "@/lib/quiz/types";

const bonusSeconds = 10;
const rewardText: Record<Reward, string> = {
  life: "a lantern relit",
  shield: "+1 Shield",
  split: "+1 50/50",
  skip: "+1 Skip",
};

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** Publishes the real header and bottom-nav heights so the stage fits the viewport at any text size. */
function useChromeSize() {
  useEffect(() => {
    const root = document.documentElement;
    const header = document.querySelector<HTMLElement>(".app-header");
    const nav = document.querySelector<HTMLElement>(".bottom-nav");
    const measure = () => {
      root.style.setProperty("--chrome-top", `${header?.offsetHeight ?? 76}px`);
      root.style.setProperty("--chrome-nav", `${nav?.offsetHeight ?? 0}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    for (const node of [header, nav]) if (node) observer?.observe(node);
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--chrome-top");
      root.style.removeProperty("--chrome-nav");
    };
  }, []);
}

type Props = { config: QuizConfig; deck: QuizDeck; href: string; chapters: number[] | "all"; chapterLabel: string };

export function QuizGame(props: Props) {
  useChromeSize();
  return (
    <DevicePronunciationProvider scope={props.href}>
      <QuizRun key={props.href} {...props} />
    </DevicePronunciationProvider>
  );
}

function QuizRun({ config, deck, href, chapters, chapterLabel }: Props) {
  const router = useRouter();
  const speech = usePronunciation();
  const reduced = usePrefersReducedMotion();
  const [state, dispatch] = useReducer(
    (current: QuizGameState, action: Parameters<typeof quizReducer>[1]) => quizReducer(current, action, deck),
    undefined, () => createGame(href, deck, config.lives));
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [best, setBest] = useState<{ previous: number; isNew: boolean } | null>(null);
  const question = currentQuestion(state, deck);
  const startedAt = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const continueButton = useRef<HTMLButtonElement>(null);
  const fuse = useRef<SVGSVGElement>(null);
  const saved = useRef(false);
  // Listen and pick starts its speed-bonus clock on the first play, not on arrival.
  const [heardKey, setHeardKey] = useState("");

  // Resume a matching unfinished run, then keep the saved run current.
  useEffect(() => {
    let cancelled = false;
    db.quizSessions.get("current").then((session) => {
      if (!cancelled && isResumable(session?.state, href, deck)) dispatch({ type: "restore", state: session.state });
    }).catch(() => {
      if (!cancelled) setStorageError("Your quiz progress cannot be saved on this device. You can still play this run.");
    }).finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [href, deck]);
  useEffect(() => {
    if (!ready) return;
    if (state.phase === "finished") {
      if (saved.current || !state.answers.length) return;
      saved.current = true;
      const summary = summarize(state);
      const missed = new Set(state.answers.filter((answer) => !answer.correct).flatMap((answer) => {
        const missedQuestion = [...deck.questions, ...deck.reserve].find((item) => item.id === answer.questionId);
        return missedQuestion ? wordsOf(missedQuestion).map((word) => word.id) : [];
      }));
      void db.transaction("rw", db.quizResults, db.quizSessions, async () => {
        const previous = await db.quizResults.filter((result) => result.mode === config.mode).toArray();
        const previousBest = previous.reduce((top, result) => Math.max(top, result.score), 0);
        await db.quizResults.add({
          id: `${Date.now().toString(36)}-${config.seed}`, mode: config.mode, chapters: config.chapters,
          length: state.order.length, lives: config.lives, score: state.score, correct: summary.correct,
          answered: summary.answered, bestStreak: state.bestStreak, outcome: summary.outcome,
          missedWordIds: [...missed].slice(0, 100), finishedAt: new Date().toISOString(),
        });
        await db.quizSessions.delete("current");
        return previousBest;
      }).then((previousBest) => setBest({ previous: previousBest, isNew: state.score > previousBest && state.score > 0 }))
        .catch(() => setStorageError("This result could not be saved to your quiz history."));
      return;
    }
    db.quizSessions.put({ id: "current", state, updatedAt: new Date().toISOString() })
      .catch(() => setStorageError("Your quiz progress cannot be saved on this device. You can still play this run."));
  }, [ready, state, config, deck]);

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
    const elapsed = question.kind === "flash" || !clockStarted ? null : performance.now() - startedAt.current;
    dispatch({ type: "answer", choice, correct, elapsedMs: elapsed });
    const streak = correct ? state.streak + 1 : 0;
    const shielded = !correct && state.shield;
    const lives = correct ? state.lives : shielded ? state.lives : state.lives - 1;
    setAnnouncement(correct
      ? `Correct. Combo ×${multiplier(streak)}.`
      : `${shielded ? "Shield blocked the miss." : `Lantern lost. ${lives} of ${state.maxLives} left.`} ${solutionText(question)}`);
  }
  function usePower(kind: PowerUp) {
    if (!question) return;
    if (kind === "split") {
      dispatch({ type: "split", hidden: splitChoices(question) });
      setAnnouncement("Two wrong answers removed.");
    } else if (kind === "shield") {
      dispatch({ type: "shield" });
      setAnnouncement("Shield raised. Your next miss costs no lantern.");
    } else {
      speech?.stop();
      dispatch({ type: "skip" });
      setAnnouncement("Question skipped. Here is a new one.");
    }
  }
  function next() {
    speech?.stop();
    dispatch({ type: "next" });
    setAnnouncement("");
  }

  // Keys 1–4 answer, Enter continues, Space turns a flash card.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || !question) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) return;
      const onControl = Boolean(target?.closest("button, a, summary"));
      if (state.phase === "question" && question.kind !== "flash" && /^[1-4]$/.test(event.key)) {
        const choice = Number(event.key) - 1;
        const total = question.kind === "fill" ? question.options.length : question.choices.length;
        if (choice < total && !state.hidden.includes(choice)) { event.preventDefault(); answer(choice, choice === question.answer); }
      } else if (state.phase === "question" && question.kind === "flash" && !onControl && event.key === " ") {
        event.preventDefault(); dispatch({ type: "flip" });
      } else if (question.kind === "choice" && question.audio && !onControl && event.key === " ") {
        event.preventDefault(); playWord();
      } else if (state.phase === "feedback" && !onControl && event.key === "Enter") {
        event.preventDefault(); next();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (!deck.questions.length) return (
    <Empty className="study-empty">
      <h1>No questions in this selection</h1>
      <p>These chapters have no questions for {modeLabels[config.mode].toLowerCase()} yet. Choose other chapters or another game.</p>
      <Button asChild><Link href="/quiz">Change quiz setup</Link></Button>
    </Empty>
  );

  if (state.phase === "finished") {
    const summary = summarize(state);
    const missedWords = uniqueWords(state.answers.filter((item) => !item.correct).flatMap((item) => {
      const missedQuestion = [...deck.questions, ...deck.reserve].find((entry) => entry.id === item.questionId);
      return missedQuestion ? wordsOf(missedQuestion) : [];
    }));
    return (
      <div className="quiz-stage quiz-finish" data-outcome={summary.outcome}>
        <FinishScene outcome={summary.outcome} />
        <div className="quiz-finish-copy">
          <h1 tabIndex={-1} ref={heading}>{summary.outcome === "cleared" ? "Quiz cleared" : "Out of lanterns"}</h1>
          <p>{summary.outcome === "cleared"
            ? `You finished all ${state.order.length} questions with ${state.lives} ${state.lives === 1 ? "lantern" : "lanterns"} still lit.`
            : `Your last lantern went out at question ${state.answers.length} of ${state.order.length}.`}</p>
        </div>
        <section className="quiz-paper quiz-results" aria-labelledby="quiz-results-title">
          <h2 id="quiz-results-title" className="sr-only">Results</h2>
          {best?.isNew ? <p className="quiz-best-badge"><span className="quiz-best-mark" aria-hidden="true">最</span>New personal best for {modeLabels[config.mode].toLowerCase()}</p> : null}
          <dl className="quiz-result-list">
            <div><dt>Score</dt><dd className="quiz-number">{state.score.toLocaleString("en")}</dd></div>
            <div><dt>Correct</dt><dd><span className="quiz-number">{summary.correct}</span> of {summary.answered} <span className="muted">({summary.accuracy}%)</span></dd></div>
            <div><dt>Best streak</dt><dd className="quiz-number">{state.bestStreak}</dd></div>
            {best && !best.isNew && best.previous > 0 ? <div><dt>Personal best</dt><dd className="quiz-number">{best.previous.toLocaleString("en")}</dd></div> : null}
          </dl>
          {missedWords.length ? <>
            <h3>Words to revisit</h3>
            <ul className="quiz-revisit">
              {missedWords.map((word) => <li key={word.id}><WordLine word={word} link /></li>)}
            </ul>
          </> : <p className="quiz-clean">No misses this run.</p>}
        </section>
        {storageError ? <StudyAlert variant="error">{storageError}</StudyAlert> : null}
        <div className="quiz-finish-actions">
          <Button className="quiz-primary" onClick={() => router.push(quizHref({ ...config, chapters, seed: newSeed() }))}>
            <RotateCcw aria-hidden="true" />Play again
          </Button>
          <Button asChild variant="secondary"><Link href="/quiz">Change quiz setup</Link></Button>
        </div>
      </div>
    );
  }

  if (!question || !ready) return (
    <div className="quiz-stage" aria-busy="true">
      <p className="quiz-loading">Lighting the lanterns…</p>
    </div>
  );

  const feedback = state.phase === "feedback" ? state.feedback : null;
  const level = multiplier(state.streak) as 1 | 2 | 3;
  const toReward = rewardEvery - (state.streak % rewardEvery);
  const timed = question.kind !== "flash";
  return (
    <div className="quiz-stage" data-mode={config.mode} data-phase={state.phase}>
      <header className="quiz-hud">
        <Button asChild variant="ghost" size="icon" className="quiz-quit">
          <Link href="/quiz" aria-label="Leave quiz. Your progress is saved."><X aria-hidden="true" /></Link>
        </Button>
        <div className="quiz-progress">
          <p><span>{modeLabels[config.mode]} · {chapterLabel}</span><span className="quiz-number">{state.index + 1} / {state.order.length}</span></p>
          <Progress tone="night" aria-label="Quiz progress" value={state.answers.length} max={state.order.length} />
        </div>
        <p className="quiz-score" aria-label={`Score ${state.score}`}>
          <span className="quiz-number">{state.score.toLocaleString("en")}</span>
          {feedback?.correct ? <span className="quiz-points-pop" key={state.answers.length} aria-hidden="true">+{feedback.points}</span> : null}
        </p>
      </header>

      <div className="quiz-status">
        <div className="quiz-lanterns" data-shield={state.shield} role="img"
          aria-label={`${state.lives} of ${state.maxLives} lanterns lit${state.shield ? ", shield raised" : ""}`}>
          {Array.from({ length: state.maxLives }, (_, index) => <Lantern key={index} index={index} lit={index < state.lives} />)}
          {state.shield ? <svg className="quiz-shield-arc" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path d="M2 28C14 4 86 4 98 28" pathLength={1} /></svg> : null}
        </div>
        <div className="quiz-combo" data-level={level}>
          <ComboFlame level={level} />
          <div>
            <p className="quiz-combo-value"><span className="quiz-number">×{level}</span> combo</p>
            <p className="quiz-reward-meter" aria-label={`${toReward} more correct for a reward`}>
              {Array.from({ length: rewardEvery }, (_, index) => <span key={index} data-filled={index < state.streak % rewardEvery} />)}
            </p>
          </div>
        </div>
      </div>

      {timed ? <BonusTimer key={`bonus:${questionKey}:${clockStarted}`} waiting={!clockStarted}
        running={state.phase === "question" && clockStarted} animate={!reduced && clockStarted} fuse={fuse} /> : null}

      <section key={questionKey} className="quiz-card quiz-paper" data-result={feedback ? (feedback.correct ? "correct" : "wrong") : undefined}
        aria-labelledby="quiz-question">
        <p className="quiz-card-meta">Chapter {question.lessonNumber}</p>
        {feedback?.correct ? <SealStamp /> : null}
        <QuestionBody question={question} state={state} heading={heading} flip={() => dispatch({ type: "flip" })} onPlay={playWord} />
      </section>

      {question.kind === "flash"
        ? <FlashActions state={state} onFlip={() => dispatch({ type: "flip" })} onRate={(knew) => answer(null, knew)} />
        : <ChoiceGrid question={question} state={state} onAnswer={(choice) => answer(choice, choice === question.answer)} />}

      {feedback ? (
        <section className="quiz-feedback quiz-paper" data-correct={feedback.correct} aria-labelledby="quiz-feedback-title">
          <h2 id="quiz-feedback-title">
            {feedback.correct ? <Check aria-hidden="true" /> : feedback.shieldUsed ? <Shield aria-hidden="true" /> : <X aria-hidden="true" />}
            {feedback.correct ? `Correct, +${feedback.points}` : feedback.shieldUsed ? "Missed, but your shield held" : question.kind === "flash" ? "Keep practicing this one" : "Not quite"}
          </h2>
          {feedback.reward ? <p className="quiz-reward"><span className="quiz-reward-burst" aria-hidden="true" />{rewardEvery} in a row: {rewardText[feedback.reward]}</p> : null}
          <Solution question={question} />
          <Button ref={continueButton} className="quiz-primary button-block" onClick={next}>
            {state.lives === 0 ? "See results" : state.index + 1 >= state.order.length ? "Finish quiz" : "Next question"}
            <Icon name="arrow" />
          </Button>
        </section>
      ) : null}

      <div className="quiz-powerups" role="group" aria-label="Power-ups">
        <PowerButton kind="split" label="50/50" count={state.powerUps.split} icon={<Split aria-hidden="true" />}
          description="Remove two wrong answers"
          disabled={state.phase !== "question" || question.kind === "flash" || state.hidden.length > 0} onUse={usePower} />
        <PowerButton kind="shield" label="Shield" count={state.powerUps.shield} icon={<Shield aria-hidden="true" />}
          description="Your next miss costs no lantern" active={state.shield}
          disabled={state.phase !== "question" || state.shield} onUse={usePower} />
        <PowerButton kind="skip" label="Skip" count={state.powerUps.skip} icon={<SkipForward aria-hidden="true" />}
          description="Swap this question for another"
          disabled={state.phase !== "question" || state.reserveUsed >= deck.reserve.length} onUse={usePower} />
      </div>
      <p className="quiz-keys small">Keys: 1–4 answer · {config.mode === "listen" ? "Space plays the word" : "Space turns a card"} · Enter continues</p>
      {storageError ? <StudyAlert variant="error">{storageError}</StudyAlert> : null}
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </div>
  );
}

function BonusTimer({ running, waiting, animate, fuse }: {
  running: boolean; waiting: boolean; animate: boolean; fuse: React.RefObject<SVGSVGElement | null>;
}) {
  const [tier, setTier] = useState<50 | 25 | 0>(50);
  useEffect(() => {
    if (!running) return;
    const half = setTimeout(() => setTier(25), (bonusSeconds / 2) * 1000);
    const end = setTimeout(() => setTier(0), bonusSeconds * 1000);
    return () => { clearTimeout(half); clearTimeout(end); };
  }, [running]);
  return (
    <div className="quiz-bonus" data-tier={tier}>
      <BonusFuse ref={fuse} seconds={bonusSeconds} animate={animate} />
      <p className="small">{waiting ? <>Speed bonus <span className="quiz-number">+50</span> starts when you play the word</>
        : tier ? <>Speed bonus <span className="quiz-number">+{tier}</span></> : "Speed bonus burned out"}</p>
    </div>
  );
}

function QuestionBody({ question, state, heading, flip, onPlay }: {
  question: QuizQuestion; state: QuizGameState; heading: React.RefObject<HTMLHeadingElement | null>; flip: () => void; onPlay: () => void;
}) {
  if (question.kind === "flash") return (
    <div className="quiz-flash" data-flipped={state.flipped}>
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className="sr-only">
        {state.flipped ? `Answer for ${question.word.hanzi}` : `What is ${question.word.hanzi}? Recall its pinyin and meaning.`}
      </h2>
      <div className="quiz-flash-inner" onClick={state.flipped ? undefined : flip} aria-hidden="true">
        <div className="quiz-flash-face quiz-flash-front">
          <span className="quiz-hanzi" lang="zh-Hans">{question.word.hanzi}</span>
          <span className="small muted">Recall its pinyin and meaning</span>
        </div>
        <div className="quiz-flash-face quiz-flash-back">
          <span className="quiz-hanzi quiz-hanzi-small" lang="zh-Hans">{question.word.hanzi}</span>
          <span className="pinyin"><PinyinText>{question.word.pinyin}</PinyinText></span>
          <span>{question.word.meaning}</span>
        </div>
      </div>
      {state.flipped ? <div className="quiz-flash-answer">
        <p className="sr-only">{question.word.pinyin}. {question.word.meaning}.</p>
        <SoundButton id={`quiz:${question.word.id}`} hanzi={question.word.hanzi} />
      </div> : null}
    </div>
  );
  if (question.kind === "fill") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    const chosen = feedback?.choice ?? null;
    return (
      <div className="quiz-fill">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className="quiz-prompt">Choose the word that fills the gap.</h2>
        <p className="quiz-sentence" lang="zh-Hans">
          {question.before}
          <span className="quiz-blank" data-state={feedback ? (feedback.correct ? "correct" : "wrong") : "open"}>
            {feedback ? <>
              {!feedback.correct && chosen !== null ? <del>{question.options[chosen]}</del> : null}
              <ins>{question.options[question.answer]}</ins>
            </> : <span className="sr-only">blank</span>}
          </span>
          {question.after}
        </p>
        <p className="quiz-translation">{question.translation}</p>
        {feedback && question.pinyin ? <p className="pinyin"><PinyinText>{question.pinyin}</PinyinText></p> : null}
      </div>
    );
  }
  if (question.audio) return <ListenPrompt question={question} heading={heading} onPlay={onPlay} />;
  return (
    <div className="quiz-choice-question">
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className="quiz-prompt">{question.prompt}</h2>
      {question.promptZh ? <p className="quiz-hanzi quiz-prompt-zh" lang="zh-Hans">{question.promptZh}</p> : null}
      {question.promptPinyin ? <p className="pinyin quiz-prompt-pinyin"><PinyinText>{question.promptPinyin}</PinyinText></p> : null}
    </div>
  );
}

const listenId = (question: QuizQuestion) => `listen:${question.id}`;

/** Listen and pick: the word is heard, never shown, until the answer is in.
 * Playback is always the learner's tap or Space; nothing autoplays. */
function ListenPrompt({ question, heading, onPlay }: {
  question: QuizQuestion & { kind: "choice" }; heading: React.RefObject<HTMLHeadingElement | null>; onPlay: () => void;
}) {
  const speech = usePronunciation();
  const id = listenId(question);
  const speaking = speech?.state.active === id;
  const available = Boolean(speech?.state.available);
  return (
    <div className="quiz-choice-question quiz-listen" data-speaking={speaking || undefined}>
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className="quiz-prompt">{question.prompt}</h2>
      <Button className="quiz-listen-play" disabled={!available} aria-pressed={speaking}
        aria-label={speaking ? "Stop the word" : "Play the word"} onClick={onPlay}>
        <span className="quiz-listen-ripple" aria-hidden="true" />
        <span className="quiz-listen-ripple" aria-hidden="true" />
        {speaking ? <Square aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
      </Button>
      {available ? <p className="small muted">{speaking ? "Listening…" : "Tap to hear the word, as often as you like."}</p>
        : speech?.state.status === "loading_voices" ? <p className="small muted" role="status">Checking device pronunciation…</p>
        : <PronunciationNotice />}
    </div>
  );
}

function ChoiceGrid({ question, state, onAnswer }: {
  question: Exclude<QuizQuestion, { kind: "flash" }>; state: QuizGameState; onAnswer: (choice: number) => void;
}) {
  const options = question.kind === "fill" ? question.options : question.choices;
  const zh = question.kind === "fill" || question.choiceLang === "zh";
  const feedback = state.phase === "feedback" ? state.feedback : null;
  return (
    <div className="quiz-choices" data-lang={zh ? "zh" : "en"} role="group" aria-label="Answers">
      {options.map((option, index) => {
        const split = state.hidden.includes(index);
        const result = feedback ? index === question.answer ? "correct" : index === feedback.choice ? "wrong" : "idle" : undefined;
        return (
          <Button key={index} variant="secondary" className="quiz-choice" data-result={result} data-split={split || undefined}
            disabled={Boolean(feedback) || split} aria-hidden={split || undefined} tabIndex={split ? -1 : undefined}
            onClick={() => onAnswer(index)}>
            <span className="quiz-choice-key" aria-hidden="true">{index + 1}</span>
            <span className="quiz-choice-text" lang={zh ? "zh-Hans" : undefined}>{option}</span>
            {result === "correct" ? <Check className="quiz-choice-mark" aria-label="Correct answer" /> : null}
            {result === "wrong" ? <X className="quiz-choice-mark" aria-label="Your answer" /> : null}
          </Button>
        );
      })}
    </div>
  );
}

function FlashActions({ state, onFlip, onRate }: { state: QuizGameState; onFlip: () => void; onRate: (knew: boolean) => void }) {
  if (state.phase !== "question") return null;
  if (!state.flipped) return (
    <div className="quiz-flash-actions">
      <Button className="quiz-primary button-block" onClick={onFlip}>Show answer</Button>
    </div>
  );
  return (
    <div className="quiz-flash-actions quiz-flash-rate">
      <Button variant="secondary" className="quiz-rate" data-rate="missed" onClick={() => onRate(false)}>
        <X aria-hidden="true" />Still learning
      </Button>
      <Button variant="secondary" className="quiz-rate" data-rate="knew" onClick={() => onRate(true)}>
        <Check aria-hidden="true" />I knew it
      </Button>
    </div>
  );
}

function PowerButton({ kind, label, description, count, icon, disabled, active, onUse }: {
  kind: PowerUp; label: string; description: string; count: number; icon: ReactNode;
  disabled: boolean; active?: boolean; onUse: (kind: PowerUp) => void;
}) {
  return (
    <Button variant="ghost" className="quiz-power" data-power={kind} data-active={active || undefined}
      disabled={disabled || count < 1} aria-pressed={active ?? undefined}
      aria-label={`${label}: ${description}. ${count} left.`} title={description} onClick={() => onUse(kind)}>
      {icon}
      <span>{label}</span>
      <span className="quiz-power-count quiz-number" aria-hidden="true">{count}</span>
    </Button>
  );
}

function Solution({ question }: { question: QuizQuestion }) {
  const words = wordsOf(question);
  return (
    <div className="quiz-solution">
      {question.kind === "choice" && question.explanation ? <p>{question.explanation}</p> : null}
      <ul className="quiz-words">
        {words.map((word) => <li key={word.id}><WordLine word={word} /></li>)}
      </ul>
    </div>
  );
}

function WordLine({ word, link }: { word: QuizWord; link?: boolean }) {
  return (
    <span className="quiz-word">
      <span className="quiz-word-text">
        <span className="zh" lang="zh-Hans">{word.hanzi}</span>
        <span className="pinyin"><PinyinText>{word.pinyin}</PinyinText></span>
        <span className="quiz-word-meaning">{word.meaning}</span>
        {link ? <Link className="small" href={`/vocabulary?${new URLSearchParams({ q: word.hanzi, item: word.id })}`}>
          Chapter {word.lessonNumber} word details
        </Link> : null}
      </span>
      <SoundButton id={`quiz-word:${word.id}`} hanzi={word.hanzi} />
    </span>
  );
}

function wordsOf(question: QuizQuestion): QuizWord[] {
  return question.kind === "choice" ? question.words : [question.word];
}
function uniqueWords(words: QuizWord[]) {
  const seen = new Set<string>();
  return words.filter((word) => !seen.has(word.id) && Boolean(seen.add(word.id)));
}
function solutionText(question: QuizQuestion) {
  if (question.kind === "flash") return `${question.word.hanzi}: ${question.word.pinyin}, ${question.word.meaning}.`;
  if (question.kind === "fill") return `The answer is ${question.options[question.answer]}.`;
  return `The answer is ${question.choices[question.answer]}.`;
}
