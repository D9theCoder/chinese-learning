import { MonsterHsk1, type BossMonsterState } from "./MonsterHsk1";

/** A boss portrait. Decorative; the boss's name and the result are text beside it.
 * Any `hsk-1` id draws the HSK 1 monster until the owner decides how many there are.
 * `hit` is a one-shot: replay it by remounting (`key`) or by leaving `hit` and returning. */
export function BossMonster({ monsterId, state }: { monsterId: string; state: BossMonsterState }) {
  if (/^hsk-1(-|$)/u.test(monsterId)) return <MonsterHsk1 state={state} />;
  return null;
}
