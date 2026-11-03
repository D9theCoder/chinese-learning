"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { Check, Flame, Star } from "lucide-react";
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
  const percent = Math.min(100, Math.round((summary.today / summary.goal) * 100));
  return (
    <section className="night-panel practice-goal" aria-label="Today's writing">
      <div className="practice-goal-main">
        <p className="practice-goal-title">
          {summary.goalMet ? <Check aria-hidden="true" /> : null}
          {summary.goalMet ? "Daily goal met" : `${summary.goal - summary.today} more to reach today's goal`}
        </p>
        <div
          className="practice-goal-track"
          role="progressbar"
          aria-label="Characters finished today"
          aria-valuemin={0}
          aria-valuemax={summary.goal}
          aria-valuenow={Math.min(summary.today, summary.goal)}
        >
          <span style={{ transform: `scaleX(${percent / 100})` }} data-met={summary.goalMet || undefined} />
        </div>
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
    </section>
  );
}
