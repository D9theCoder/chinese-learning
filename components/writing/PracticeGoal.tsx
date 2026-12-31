"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckIcon, FlameIcon, StarIcon } from "@/components/icons";
import { NightPanel } from "@/components/ui/night-panel";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/storage/db.client";
import { useAppPreferences } from "@/lib/storage/preferences";
import { summarizePractice, xpPerLevel } from "@/lib/writing/practice-stats";
import { useT } from "@/lib/i18n/LanguageProvider";
import { T } from "@/components/ui/T";
import { cn } from "cn";

/** Daily goal, streak and level, derived from saved handwriting attempts. */
export function PracticeGoal() {
  const t = useT();
  const preferences = useAppPreferences();
  const all = useLiveQuery(async () => {
    try {
      return await db.writingAttempts.toArray();
    } catch {
      // The goal is a summary only; practice itself saves its own attempts and reports its own errors.
      return null;
    }
  }, []);
  if (all === null) return null;
  // While the attempts load the panel keeps its place, unseen, so nothing below it moves.
  const summary = summarizePractice(all ?? [], new Date(), preferences?.writingGoal);
  return (
    <NightPanel
      className={cn("mb-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4! py-2.5!", !all && "invisible")}
      aria-label={t("Today's writing")}
    >
      <div className="min-w-0 flex-[1_1_220px] max-md:flex max-md:flex-wrap max-md:items-center max-md:justify-between max-md:gap-x-3">
        <p className="m-0 md:mb-2 flex items-center gap-1.5 font-[650] text-(length:--type-label)">
          {summary.goalMet ? <CheckIcon aria-hidden="true" className="size-[18px] text-gold" /> : null}
          {summary.goalMet ? t("Daily goal met") : t("{count} more to reach today's goal", { count: summary.goal - summary.today })}
        </p>
        <Progress
          cells
          className="[--cell:18px] md:[--cell:30px]"
          aria-label={t("Characters finished today")}
          value={summary.today}
          max={summary.goal}
          complete={summary.goalMet}
        />
        {/* On a phone the line above and the cells already say it; keep it for screen readers. */}
        <p className="mt-1.5 mb-0 text-(length:--type-label) text-on-night-muted max-md:sr-only">
          <T params={{ today: summary.today, goal: summary.goal }}>{"{today} of {goal} characters today"}</T>
        </p>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1.5 p-0 text-(length:--type-label) text-on-night-muted">
        <li data-active={summary.streak > 0 || undefined} className="group flex items-center gap-1.5">
          <FlameIcon
            aria-hidden="true"
            className="size-[18px] group-data-[active]:fill-cinnabar group-data-[active]:text-cinnabar"
          />
          <span>
            <strong className="text-(length:--type-section) text-on-night tabular-nums">
              {summary.streak}
            </strong>{" "}
            <T>{"day streak"}</T>
          </span>
        </li>
        <li className="flex items-center gap-1.5">
          <StarIcon aria-hidden="true" className="size-[18px] text-gold" />
          <span>
            <T>Level</T>{" "}
            <strong className="text-(length:--type-section) text-on-night tabular-nums">
              {summary.level}
            </strong>
            <span className="tabular-nums">
              {" "}
              · {summary.levelXp}/{xpPerLevel} XP
            </span>
          </span>
        </li>
      </ul>
    </NightPanel>
  );
}
