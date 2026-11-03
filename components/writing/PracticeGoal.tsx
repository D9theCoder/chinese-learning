"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Flame, Star } from "lucide-react";
import { NightPanel } from "@/components/ui/night-panel";
import { Progress } from "@/components/ui/progress";
import { db } from "@/lib/storage/db.client";
import { summarizePractice, xpPerLevel } from "@/lib/writing/practice-stats";

/** Daily goal, streak and level, derived from saved handwriting attempts. */
export function PracticeGoal() {
  const all = useLiveQuery(async () => {
    try { return await db.writingAttempts.toArray(); }
    catch { return null; }
  }, []);
  if (!all) return null;
  const summary = summarizePractice(all);
  return (
    <NightPanel className="practice-goal" aria-label="Today's writing">
      <div className="practice-goal-main">
        <p className="practice-goal-title">
          {summary.goalMet ? <Check aria-hidden="true" /> : null}
          {summary.goalMet ? "Daily goal met" : `${summary.goal - summary.today} more to reach today's goal`}
        </p>
        <Progress tone="night" aria-label="Characters finished today" value={summary.today} max={summary.goal} complete={summary.goalMet} />
        <p className="practice-goal-count small">{summary.today} of {summary.goal} characters today</p>
      </div>
      <ul className="practice-goal-stats">
        <li data-active={summary.streak > 0 || undefined}>
          <Flame aria-hidden="true" />
          <span><strong>{summary.streak}</strong> day streak</span>
        </li>
        <li>
          <Star aria-hidden="true" />
          <span>Level <strong>{summary.level}</strong>
            <span className="practice-goal-xp"> · {summary.levelXp}/{xpPerLevel} XP</span></span>
        </li>
      </ul>
    </NightPanel>
  );
}
