# Boss shield

The ring of brass segments around the boss during a fight and a shadow duel
(`docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-02-world-build.md` §6.2). Drawn by the
advisor and pasted verbatim; the art log lists the commit.

- `parts.ts`: `bossShieldInner(count, cracked, fresh)`, viewBox `0 0 320 320`;
  the boss's 240 box sits centred at 75% of it (`BOSS_SHIELD_BOSS_SHARE`). No
  ids.
- `BossShield.tsx`: the `svg` (decorative); `broken` removes the ring.
- `boss-shield.css`: the one-shot flash and break, motion only.

The segments take no answer data, so a right and a wrong answer cannot look
different. Segment k cracks when the learner leaves question k (the caller
decides); the count is the paper's item count (12 for a boss, fewer for a
shadow duel). A cracked segment is dull steel with a white fissure; an intact
one is brass. Under reduced motion or Celebrations off nothing animates and a
broken shield shows nothing.
