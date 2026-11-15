import { CheckIcon, CloseIcon, SpeakerIcon, StopIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { PronunciationNotice, SoundButton, usePronunciation } from "@/components/pronunciation/Pronunciation";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { isBossRound, type QuizGameState } from "@/lib/quiz/game";
import { difficultyLabels, quizText } from "@/lib/quiz/labels";
import type { ChoiceQuestion, FillQuestion, QuizConfig, QuizQuestion } from "@/lib/quiz/types";
import { cn } from "cn";
import { SealStamp } from "./QuizArt";
import {
  quizBlankClass,
  quizCardMetaClass,
  quizCardPaperClass,
  quizChoiceKeyClass,
  quizChoicesClass,
  quizFlashBackClass,
  quizFlashFrontClass,
  quizFlashInnerClass,
  quizHanziClass,
  quizHanziSmallClass,
  quizListenRippleClass,
  quizPromptClass,
  quizPromptPinyinClass,
  quizPromptZhClass,
  quizSentenceClass,
} from "./quiz-classes";

export function QuestionCard({
  config,
  question,
  state,
  feedback,
  heading,
  onFlip,
  onPlay,
}: {
  config: QuizConfig;
  question: QuizQuestion;
  state: QuizGameState;
  feedback: QuizGameState["feedback"];
  heading: React.RefObject<HTMLHeadingElement | null>;
  onFlip: () => void;
  onPlay: () => void;
}) {
  const t = useT();
  return (
    <section
      className={cn(quizCardPaperClass, "quiz-paper")}
      data-result={feedback ? (feedback.correct ? "correct" : "wrong") : undefined}
      aria-labelledby="quiz-question"
    >
      <p className={quizCardMetaClass}>
        <T params={{ number: question.lessonNumber }}>{"Chapter {number}"}</T>
        {question.kind === "choice" && question.tag ? ` · ${quizText(t, question.tag)}` : null}
        {` · ${t(difficultyLabels[config.difficulty])}`}
        {isBossRound(state) ? ` · ${t("Boss round, double points")}` : null}
      </p>
      {feedback?.correct ? <SealStamp /> : null}
      <QuestionBody
        question={question}
        state={state}
        heading={heading}
        flip={onFlip}
        onPlay={onPlay}
      />
    </section>
  );
}


export function QuestionBody({
  question,
  state,
  heading,
  flip,
  onPlay,
}: {
  question: QuizQuestion;
  state: QuizGameState;
  heading: React.RefObject<HTMLHeadingElement | null>;
  flip: () => void;
  onPlay: () => void;
}) {
  const t = useT();
  if (question.kind === "flash")
    return (
      <div className="[perspective:1100px] quiz-flash" data-flipped={state.flipped}>
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className="sr-only">
          {state.flipped
            ? t("Answer for {hanzi}", { hanzi: question.word.hanzi })
            : t("What is {hanzi}? Recall its pinyin and meaning.", { hanzi: question.word.hanzi })}
        </h2>
        <div
          className={cn(quizFlashInnerClass, "quiz-flash-inner")}
          onClick={state.flipped ? undefined : flip}
          aria-hidden="true"
        >
          <div className={cn(quizFlashFrontClass, "quiz-flash-front")}>
            <span className={cn(quizHanziClass, "quiz-hanzi")} lang="zh-Hans">
              {question.word.hanzi}
            </span>
            <span className="small muted"><T>Recall its pinyin and meaning</T></span>
          </div>
          <div className={cn(quizFlashBackClass, "quiz-flash-back")}>
            <span className={cn(quizHanziSmallClass, "quiz-hanzi")} lang="zh-Hans">
              {question.word.hanzi}
            </span>
            <span className="pinyin">
              <PinyinText>{question.word.pinyin}</PinyinText>
            </span>
            <span>{question.word.meaning}</span>
          </div>
        </div>
        {state.flipped ? (
          <div className="absolute right-3 bottom-3">
            <p className="sr-only">
              {question.word.pinyin}. {question.word.meaning}.
            </p>
            <SoundButton id={`quiz:${question.word.id}`} hanzi={question.word.hanzi} />
          </div>
        ) : null}
      </div>
    );
  if (question.kind === "fill") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    const chosen = feedback?.choice ?? null;
    return (
      <div className="quiz-fill">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Choose the word that fills the gap.</T>
        </h2>
        <p className={quizSentenceClass} lang="zh-Hans">
          {question.before}
          <span
            className={cn(quizBlankClass, "quiz-blank")}
            data-state={feedback ? (feedback.correct ? "correct" : "wrong") : "open"}
          >
            {feedback ? (
              <>
                {!feedback.correct && chosen !== null ? <del>{question.options[chosen]}</del> : null}
                <ins>{question.options[question.answer]}</ins>
              </>
            ) : (
              <span className="sr-only"><T>blank</T></span>
            )}
          </span>
          {question.after}
        </p>
        {question.hideTranslation && !feedback ? (
          <p className="my-0 mx-auto text-center text-muted-foreground"><T>English hint hidden on Hard</T></p>
        ) : (
          <p className="my-0 mx-auto text-center text-muted-foreground">{question.translation}</p>
        )}
        {feedback && question.pinyin ? (
          <p className="pinyin">
            <PinyinText>{question.pinyin}</PinyinText>
          </p>
        ) : null}
      </div>
    );
  }
  if (question.kind === "match")
    return (
      <div className="quiz-choice-question">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Link each word to its meaning.</T>
        </h2>
        <p className="my-0 mx-auto text-center text-muted-foreground">
          <T>Tap a word, then its meaning. A wrong link puts out a lantern.</T>
        </p>
      </div>
    );
  if (question.kind === "scramble") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    return (
      <div className="quiz-fill">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Put the words in order.</T>
        </h2>
        <p className="my-0 mx-auto text-center text-muted-foreground">{question.translation}</p>
        {feedback ? (
          <>
            <p className={quizSentenceClass} lang="zh-Hans">
              {question.sentence}
            </p>
            {question.pinyin ? (
              <p className="pinyin">
                <PinyinText>{question.pinyin}</PinyinText>
              </p>
            ) : null}
          </>
        ) : null}
      </div>
    );
  }
  if (question.kind === "speak") {
    const feedback = state.phase === "feedback" ? state.feedback : null;
    const hidePinyin = state.phase === "question" && question.difficulty === 3;
    return (
      <div className="quiz-choice-question grid justify-items-center gap-2">
        <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
          <T>Say this word aloud.</T>
        </h2>
        <p className={cn(quizPromptZhClass, "quiz-hanzi")} lang="zh-Hans">
          {question.word.hanzi}
        </p>
        {!hidePinyin || feedback ? (
          <p className={cn(quizPromptPinyinClass, "pinyin")}>
            <PinyinText>{question.word.pinyin}</PinyinText>
          </p>
        ) : null}
        <p className="my-0 mx-auto text-center text-muted-foreground">{question.word.meaning}</p>
      </div>
    );
  }
  if (question.audio) return <ListenPrompt question={question} heading={heading} onPlay={onPlay} />;
  return (
    <div className="quiz-choice-question">
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
        {quizText(t, question.prompt)}
      </h2>
      {question.promptZh ? (
        <p className={cn(quizPromptZhClass, "quiz-hanzi")} lang="zh-Hans">
          {question.promptZh}
        </p>
      ) : null}
      {question.promptPinyin ? (
        <p className={cn(quizPromptPinyinClass, "pinyin")}>
          <PinyinText>{question.promptPinyin}</PinyinText>
        </p>
      ) : null}
    </div>
  );
}

export const listenId = (question: QuizQuestion) => `listen:${question.id}`;

/** Listen and pick: the word is heard, never shown, until the answer is in.
 * Playback is always the learner's tap or Space; nothing autoplays. */
function ListenPrompt({
  question,
  heading,
  onPlay,
}: {
  question: QuizQuestion & { kind: "choice" };
  heading: React.RefObject<HTMLHeadingElement | null>;
  onPlay: () => void;
}) {
  const t = useT();
  const speech = usePronunciation();
  const id = listenId(question);
  const speaking = speech?.state.active === id;
  const available = Boolean(speech?.state.available);
  return (
    <div
      className="quiz-choice-question grid justify-items-center gap-3 quiz-listen"
      data-speaking={speaking || undefined}
    >
      <h2 id="quiz-question" ref={heading} tabIndex={-1} className={cn(quizPromptClass, "quiz-prompt")}>
        {quizText(t, question.prompt)}
      </h2>
      <Button
        className="quiz-listen-play"
        disabled={!available}
        aria-pressed={speaking}
        aria-label={speaking ? t("Stop the word") : t("Play the word")}
        onClick={onPlay}
      >
        <span className={cn(quizListenRippleClass, "quiz-listen-ripple")} aria-hidden="true" />
        <span className={cn(quizListenRippleClass, "quiz-listen-ripple")} aria-hidden="true" />
        {speaking ? <StopIcon aria-hidden="true" /> : <SpeakerIcon aria-hidden="true" />}
      </Button>
      {available ? (
        <p className="small muted">
          {speaking ? t("Listening…") : t("Tap to hear the word, as often as you like.")}
        </p>
      ) : speech?.state.status === "loading_voices" ? (
        <p className="small muted" role="status">
          <T>Checking device pronunciation…</T>
        </p>
      ) : (
        <PronunciationNotice />
      )}
    </div>
  );
}

export function ChoiceGrid({
  question,
  state,
  onAnswer,
}: {
  question: ChoiceQuestion | FillQuestion;
  state: QuizGameState;
  onAnswer: (choice: number) => void;
}) {
  const t = useT();
  const options = question.kind === "fill" ? question.options : question.choices;
  const zh = question.kind === "fill" || question.choiceLang === "zh";
  const feedback = state.phase === "feedback" ? state.feedback : null;
  return (
    <div
      className={cn(quizChoicesClass, "quiz-choices")}
      data-lang={zh ? "zh" : "en"}
      role="group"
      aria-label={t("Answers")}
    >
      {options.map((option, index) => {
        const split = state.hidden.includes(index);
        const result = feedback
          ? index === question.answer
            ? "correct"
            : index === feedback.choice
              ? "wrong"
              : "idle"
          : undefined;
        return (
          <Button
            key={index}
            variant="secondary"
            className="quiz-choice"
            data-result={result}
            data-split={split || undefined}
            disabled={Boolean(feedback) || split}
            aria-hidden={split || undefined}
            tabIndex={split ? -1 : undefined}
            onClick={() => onAnswer(index)}
          >
            <span className={cn(quizChoiceKeyClass, "quiz-choice-key")} aria-hidden="true">
              {index + 1}
            </span>
            <span
              className="min-w-0 [overflow-wrap:anywhere] quiz-choice-text"
              lang={zh ? "zh-Hans" : undefined}
            >
              {option}
            </span>
            {result === "correct" ? <CheckIcon className="ml-auto" aria-label={t("Correct answer")} /> : null}
            {result === "wrong" ? <CloseIcon className="ml-auto" aria-label={t("Your answer")} /> : null}
          </Button>
        );
      })}
    </div>
  );
}

export function FlashActions({
  state,
  onFlip,
  onRate,
}: {
  state: QuizGameState;
  onFlip: () => void;
  onRate: (knew: boolean) => void;
}) {
  if (state.phase !== "question") return null;
  if (!state.flipped)
    return (
      <div className="grid gap-2.5">
        <Button className="w-full quiz-primary button-block" onClick={onFlip}>
          <T>Show answer</T>
        </Button>
      </div>
    );
  return (
    <div className="grid gap-2.5 [grid-template-columns:1fr_1fr]">
      <Button variant="secondary" className="quiz-rate" data-rate="missed" onClick={() => onRate(false)}>
        <CloseIcon aria-hidden="true" />
        <T>Still learning</T>
      </Button>
      <Button variant="secondary" className="quiz-rate" data-rate="knew" onClick={() => onRate(true)}>
        <CheckIcon aria-hidden="true" /><T>I knew it</T>
      </Button>
    </div>
  );
}
