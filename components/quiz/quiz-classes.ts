import { cn } from "cn";

// Tailwind class strings shared across the quiz surface. The game stage, HUD,
// question card, boards, feedback and results render from these values.

export const quizBestBadgeClass =
  "flex items-center gap-2.5 mt-0 mb-3.5 mx-0 font-[650] text-(color:--quiz-cinnabar-deep)";

export const quizBestMarkClass = (reduced = false) =>
  cn(
    "grid place-items-center w-9 h-9 rounded-(--radius-cell) bg-(color:--quiz-cinnabar) text-(color:--quiz-paper) font-bold [transform:rotate(-8deg)]",
    !reduced && "[animation:seal-stamp_520ms_var(--motion-ease-out)_400ms_backwards]",
  );

export const quizBlankClass = (reduced = false) =>
  cn(
    "inline-flex items-baseline justify-center gap-1.5 min-w-[2.6em] mx-1 py-0 px-2 border-b-3 border-b-(color:--quiz-gold-deep) rounded-none [vertical-align:baseline] data-[state=open]:bg-[rgb(227_181_79_/_0.16)] data-[state=correct]:bg-accent data-[state=correct]:border-(color:--quiz-correct-border) data-[state=wrong]:bg-(color:--quiz-wrong-bg) data-[state=wrong]:border-(color:--quiz-cinnabar)",
    !reduced && "data-[state=open]:[animation:blank-breathe_2.4s_ease-in-out_infinite]",
  );

export const quizCardMetaClass =
  "absolute top-3 left-5 m-0 text-(length:--type-micro) font-semibold text-muted-foreground";

export const quizCardPaperClass = (reduced = false) =>
  cn(
    "bg-(color:--quiz-paper) text-foreground rounded-(--radius) relative pt-7 pb-6 px-5 flex-[1_0_auto] min-h-37.5 flex flex-col justify-center md:min-h-45 md:pt-6 md:pb-6.5 md:px-7 [@media_(max-height:_760px)]:min-h-30 [@media_(max-height:_760px)]:pt-7 [@media_(max-height:_760px)]:pb-3.5",
    !reduced && "[animation:card-enter_360ms_var(--motion-ease-out)] data-[result=wrong]:[animation:card-shake_420ms_ease-in-out]",
  );

export const quizChoiceKeyClass =
  "grid place-items-center flex-none w-7 h-7 rounded-(--radius-inner) bg-muted text-muted-foreground text-(length:--type-label) font-bold tabular-nums";

export const quizChoicesClass =
  "grid [grid-template-columns:1fr] gap-2.5 data-[lang=zh]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] data-[short]:[grid-template-columns:repeat(2,_minmax(0,_1fr))] md:data-[lang=en]:[grid-template-columns:repeat(2,_minmax(0,_1fr))]";

export const quizComboValueClass = "text-(length:--type-label) font-semibold text-(color:--quiz-on-night-muted)";

export const quizFeedbackPaperClass = (reduced = false) =>
  cn(
    "bg-(color:--quiz-paper) text-foreground rounded-(--radius) pt-4.5 pb-5 px-5 [@media_(max-height:_760px)]:pt-3 [@media_(max-height:_760px)]:pb-3.5 [@media_(max-height:_760px)]:px-4",
    !reduced && "[animation:feedback-rise_320ms_var(--motion-ease-out)]",
  );

export const quizFlashBackClass =
  "[grid-area:1_/_1] flex flex-col items-center justify-center gap-1.5 text-center [backface-visibility:hidden] [transform:rotateY(180deg)]";

export const quizFlashFrontClass =
  "[grid-area:1_/_1] flex flex-col items-center justify-center gap-1.5 text-center [backface-visibility:hidden]";

export const quizFlashInnerClass = (reduced = false) =>
  cn(
    "relative grid min-h-52.5 [transform-style:preserve-3d] cursor-pointer",
    !reduced && "[transition:transform_560ms_var(--motion-ease-out)]",
  );

export const quizHanziClass =
  "text-(length:--type-review) font-[450] leading-[1.3] tracking-[0.04em] text-foreground [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

export const quizHanziSmallClass =
  "[font-size:2rem] font-[450] leading-[1.3] tracking-[0.04em] text-foreground [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

export const quizPromptZhClass =
  "[font-size:clamp(1.6rem,_6vw,_2.4rem)] font-[450] leading-[1.3] tracking-[0.04em] text-foreground mt-2.5 mb-0 mx-auto text-center [overflow-wrap:anywhere] [@media_(max-height:_760px)]:text-(length:--type-lesson-title)";

export const quizHudClass = "grid [grid-template-columns:auto_minmax(0,_1fr)_auto] items-center gap-3";

export const quizKeysClass = "hidden m-0 text-center [@media_(hover:_hover)]:[@media_(pointer:_fine)]:block";

export const quizListenRippleClass =
  "absolute inset-0 -z-[1] rounded-[inherit] border-2 border-gold-deep opacity-0 pointer-events-none dark:border-gold";

export const quizResultsPaperClass =
  "bg-(color:--quiz-paper) text-foreground rounded-(--radius) pt-4.5 pb-5 px-5 text-left";

export const quizPointsPopClass = (reduced = false) =>
  cn(
    "absolute right-0 top-full text-(length:--type-label) font-bold text-(color:--quiz-glow) pointer-events-none",
    !reduced && "[animation:points-pop_1100ms_var(--motion-ease-out)_forwards]",
  );

export const quizPowerCountClass =
  "tabular-nums absolute top-1.5 right-2 min-w-5 h-5 px-[5px] rounded-(--radius-control) bg-(color:--quiz-gold) text-(color:--quiz-night-deep) text-(length:--type-micro) font-bold leading-[20px]";

export const quizPowerupsClass = "grid [grid-template-columns:repeat(3,_minmax(0,_1fr))] gap-2 mt-auto";

export const quizPromptClass =
  "text-(length:--type-section) mt-3.5 mb-1.5 mx-0 text-center [text-wrap:balance] focus:[outline:none]";

export const quizPromptPinyinClass =
  "[&.pinyin]:mt-3.5 [&.pinyin]:mb-0 [&.pinyin]:mx-auto [&.pinyin]:[font-size:clamp(1.5rem,_6vw,_2rem)] [&.pinyin]:text-center";

export const quizResultListClass =
  "grid [grid-template-columns:repeat(auto-fit,_minmax(120px,_1fr))] gap-y-2.5 gap-x-4 m-0";

export const quizRewardBurstClass = (reduced = false) =>
  cn(
    "w-3.5 h-3.5 flex-none rounded-[50%] bg-(color:--quiz-gold)",
    !reduced && "[box-shadow:0_0_0_0_rgb(227_181_79_/_0.6)] [animation:reward-burst_1.2s_var(--motion-ease-out)_2]",
  );

export const quizRewardClass =
  "relative flex items-center gap-2.5 mt-0 mb-2.5 mx-0 py-2 px-3 rounded-(--radius-control) bg-warning text-warning-text font-semibold";

export const quizScoreClass =
  "relative m-0 min-w-[4.5ch] text-right text-(length:--type-title) font-[650] text-(color:--quiz-gold) leading-[1.2]";

export const quizSentenceClass =
  "mt-4 mb-2 mx-auto max-w-none text-center [font-size:clamp(1.45rem,_5.4vw,_2rem)] leading-[1.9] tracking-[0.04em] [overflow-wrap:anywhere]";

export const quizShieldArcClass =
  "absolute [inset:-10px_-6px_auto] w-[calc(100%_+_12px)] h-6.5 overflow-visible pointer-events-none";

/** The quiz-only palette and spring, declared once for the setup page and the stage. */
export const quizTokensClass =
  "[--quiz-night:var(--night)] [--quiz-night-deep:var(--night-deep)] [--quiz-on-night:var(--on-night)] [--quiz-on-night-muted:var(--on-night-muted)] [--quiz-cinnabar:var(--cinnabar)] [--quiz-cinnabar-deep:#8f2a27] [--quiz-gold:var(--gold)] [--quiz-gold-deep:var(--gold-deep)] [--quiz-glow:var(--glow)] [--quiz-paper:#fbfaf5] [--quiz-correct-border:#3f8a6f] [--quiz-wrong-bg:#fbe5e1] [--quiz-wrong-text:#7d211d] [--quiz-paper-hover:#ffffff] [--quiz-missed-hover:#f6d3cd] [--quiz-knew-hover:#a3dbc6] [--quiz-type-flash-hanzi:clamp(3rem,_15vw,_4.6rem)] [--quiz-lantern-unlit:#3d5a5c] [--quiz-flame-hot:#e0603a] [--quiz-flame-ember:#6f8584] [--quiz-flame-ember-core:#a9c6c1] [--quiz-fuse-cord:#c9b98f] [--quiz-spark:#fff3c4] [--quiz-burst-cinnabar:#e36a5c] [--quiz-shield-glow:rgb(185_230_213_/_0.8)]";

export const quizStageClass = cn(
  quizTokensClass,
  "relative flex flex-col gap-3 -mx-5.5 pt-3.5 pb-4.5 px-4.5 h-[calc(100dvh_-_var(--chrome-top,_76px)_-_var(--chrome-nav,_5rem))] overflow-y-auto [overscroll-behavior:contain] [scrollbar-width:thin] [scrollbar-color:rgb(255_255_255_/_0.3)_transparent] [background:radial-gradient(120%_60%_at_50%_-10%,_rgb(255_210_122_/_0.16),_transparent_60%),_var(--quiz-night)] text-(color:--quiz-on-night) [isolation:isolate] max-xs:-mx-4.5 max-xs:px-3.5 md:max-w-180 md:my-0 md:mx-auto md:pt-5 md:pb-5.5 md:px-7 md:rounded-(--radius) md:h-[min(880px,_calc(100dvh_-_var(--chrome-top,_76px)_-_44px))] [@media_(max-height:_760px)]:gap-2 [@media_(max-height:_760px)]:pt-2.5 [@media_(max-height:_760px)]:pb-3",
);

export const quizStageFinishClass = cn(quizStageClass, "items-stretch text-center pt-6");

export const quizTileColumnClass = "grid content-start gap-2.5";

export const quizTileClass =
  "min-h-14 justify-start gap-2 py-2 px-3 text-left whitespace-normal data-[picked=true]:border-(color:--quiz-gold) data-[picked=true]:bg-(color:--quiz-paper-hover) data-[picked=true]:outline-2 data-[picked=true]:outline-(color:--quiz-gold) data-[picked=true]:-outline-offset-2";

export const quizScrambleRowClass =
  "flex flex-wrap items-center justify-center gap-2 min-h-17 py-2.5 px-3 rounded-(--radius) border-2 border-dashed border-(color:--quiz-on-night-muted)";
