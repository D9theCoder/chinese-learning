# Stage C1: Express world architecture

Date: 2026-11-17. Read `express-revamp-00-overview.md` first (decisions D1–D10,
G1–G9). Stage B should be merged first: this stage assumes no speaking, no
topics, and the shared listening item from B4.

Goal: replace Express Learn's four paths (By lesson, Word list, Grammar,
Specialized HSK topics) with **one gamified world page**: planets (HSK levels)
→ regions (lessons) → levels (short paged sessions), with scored assessments
and a graded boss per region. Word list and Grammar remain as two supplementary
entry cards on the same page (D8). This file covers data, rules, storage and
routes; `express-revamp-04-world-design.md` covers the look.

## 1. Domain model

```ts
// lib/express/world/types.ts (names are suggestions)
type PlanetId = `hsk-${number}`;            // "hsk-1"
interface Planet {
  id: PlanetId;
  hskLevel: number;                          // 1, 2, …
  title: string;                             // fictional planet name, authored
  status: "published" | "locked";
  bookIds: string[];                         // ["dc2-ec1"]; [] when locked
  artId: string;                             // which planet SVG to render
  regions: RegionRef[];                      // derived, see §2
}
interface Region {
  id: string;                                // "hsk-1-r01"
  planetId: PlanetId;
  lessonId: string;                          // canonical "dc2-ec1-l01"
  order: number;                             // 1..15
  title: string;                             // fictional region name, authored
  nodes: WorldNode[];                        // ordered path on the map
}
type WorldNode =
  | { kind: "level"; id: string; index: number }           // "hsk-1-r01-l1"
  | { kind: "assessment"; id: string; afterLevel: number } // every 3 levels
  | { kind: "boss"; id: string };                          // last node
```

Node order example for a region with 5 levels:
`L1 L2 L3 A1 L4 L5 BOSS`. With 6 levels: `L1 L2 L3 A1 L4 L5 L6 A2 BOSS`
(assessment after every 3 levels, G4, so a 6-level region ends with an
assessment and then the boss; this is what PR #41 implemented).

## 2. HSK templating (D2, D3)

- **Planet config** in one data file, e.g. `lib/express/world/planets.json`
  (validated by a JSON schema in `schemas/`). HSK 1 → `bookIds: ["dc2-ec1"]`,
  `status: "published"`. HSK 2–6 (or 2–9; D3 undecided — render whatever the
  config lists) → `status: "locked"`, `bookIds: []`.
- **Regions derive from the mounted book**: the manifest's book → its lessons
  in canonical order. Adding HSK 2 later = mount the book (manifest + `books/`),
  add `bookIds` and flip `status`, add authored content files (§3). No
  component code changes. Write a test that a fake second planet config with a
  fixture book renders regions without code edits.
- **Level boundaries** (which words count as HSK n) are config too, optional
  per planet (e.g. `wordListPath`); unused while D1 says "keep book words as
  is". The validator (§4) checks planet-crossing using book lesson membership.
- Replace or absorb `lib/express/curation/courses.json` (`hsk-1-curated`, …);
  it should not survive as a second source of planet truth.
- The **Lessons page** (D9) reads the same planet config to group the book
  under "HSK 1" and show locked HSK 2+ entries. Keep the Lessons reader itself
  unchanged.

## 3. Authored content (D4, D5)

The world's levels are **authored by the app**, not projected from the book.
Vocabulary comes from the book; everything else may be newly written.

- **Location:** outside `books/` and outside `public/`, e.g.
  `content/express/hsk-1/r01.json` … `r15.json` (one file per region). Server
  access only, like the corpus.
- **Schema:** `schemas/express-region.schema.json`; regenerate app types with
  the existing generator pattern (`npm run corpus:types` style), never
  hand-edit `*.generated.*`.
- **Labelling:** every authored record carries `"origin": "authored"`;
  textbook-quoted records carry `"origin": "source"` and the canonical ID they
  quote. The UI labels authored teaching text as app-written (as `Bubble`'s
  "Study tip" does today), never as textbook text.
- **Cast:** Ge-chan is the protagonist (`components/express/GeChan.tsx`
  exists). A small authored cast replaces 阿明, 马丁, etc. in Express only;
  define the cast once (`content/express/cast.json`: id, Hanzi name, pinyin,
  short bio) and reference by id from dialogues.
- **Allowed to diverge (D4):** example sentences, tone practice, character
  names, fun facts (`FloatingFunFact.tsx` exists), grammar explanations,
  exercises. **Not allowed:** teaching words that are not in the book, or
  material from another planet.
- **Level content shape** (6–8 steps, 3–5 minutes, G3): a mix of *teach* steps
  (word card with audio, mini-dialogue with Ge-chan, grammar note, fun fact)
  and *practice* steps (the item types in §5). Each region's levels together
  must cover every main-group vocabulary item of that lesson at least once, and
  the lesson's grammar points.
- **Answer keys** are mandatory for every practice item.
- **Font subset:** authored Hanzi must be in the Kai subset. Run
  `python3 scripts/prepare-hanzi-font.py` after content changes (`AGENTS.md`).
- **Indonesian:** UI strings go in `lib/i18n/messages.id.json`; authored
  learning content is English-only unless the owner decides otherwise
  (overview, open items).
- **Writing volume** is large (15 regions × ~5 levels × ~7 steps + assessments
  + bosses). Author region by region; ship HSK 1 regions incrementally behind
  the map (unfinished regions show "Coming soon" rather than empty levels).

## 4. Content validator

Add `scripts/validate-express-content.*` and run it from `npm run corpus:check`
and `npm run build` (where corpus validation already runs).

Checks:

1. Schema validity for every region file, planet config and cast file.
2. **Vocabulary scope (D6):** segment every Hanzi string in a region's items
   and teaching text; every word must be in the vocabulary of this region's
   lesson or an earlier lesson of the same planet (use
   `generated/vocabulary-index.json`, which has `lesson_id` per entry), or in
   an explicit per-region allowlist for function words/particles/names of the
   cast. Report the offending word, file and item id. Treat a single-character
   fallback match carefully (a character inside a known word is fine; an
   unknown multi-character word is not).
3. **No planet crossing:** no word whose first appearance is in a book mounted
   under a different planet.
4. Answer keys present and consistent (choice answer is one of the options;
   ordering answer uses exactly the tiles; handwriting target is a single Han
   character with stroke data in `public/`).
5. Node structure: assessments after every 3 levels, exactly one boss last.
6. Every main vocabulary item of the lesson covered at least once across the
   region's levels (warning, not error, while authoring is in progress).
7. Cast references resolve.

## 5. Item types and scoring (G6–G9)

All items in assessments and bosses are scored; levels use the same items for
practice (feedback shown, nothing recorded as a grade).

| Item | Answer | Points |
| --- | --- | --- |
| Listen and choose (Hanzi or pinyin) — from B4 | one of 3–4 tiles | 1 |
| Tone listening (hear, pick tone 1–4/neutral) — B4 variant | tone | 1 |
| Meaning choice (see Hanzi, pick meaning) | tile | 1 |
| Reverse choice (see meaning, pick Hanzi) | tile | 1 |
| Match pairs (Hanzi ↔ meaning, 4–5 pairs) | all pairs | 1 per pair, or 1 for the set (pick one rule and document it) |
| Sentence scramble (order tiles) | exact order | 1 |
| Fill the blank (choose word) | tile | 1 |
| Typed pinyin (with tone numbers or marks) | normalised string | 1 |
| Handwriting (one character) | stroke checker | 1 × G8 multiplier |

No speaking items (G7). Reuse quiz logic where it already exists
(`lib/quiz/deck.ts`, `components/quiz/`) rather than duplicating.

**Handwriting (G8):** reuse the writing-practice stroke checker (the same
algorithm and mistake count as `/writing`; see `lib/writing/` and
`components/writing/`). Score per character:
`0 mistakes → 1.0`, `1 → 0.8`, `2 → 0.7`, `3 → 0.6`, `4+ → 0`. Hints that
reveal the character outline do not add mistakes or cost points (matching
`PracticeSession` in `lib/writing/practice-model.ts` and owner confirmation).
Put the mapping in one pure function with unit tests.

**Score (G9):** `round(100 × earned / possible)`. Boss pass: `score ≥ 75`
(constant in one place, e.g. `BOSS_PASS_MARK`).

**Boss composition:** draws from the whole region (every level's words and
grammar), ~12–15 items, at least one handwriting item and at least two
listening items, item order shuffled with a seeded RNG stored with the
attempt so a resume shows the same paper. Retries generate a new paper from
the authored pool (author more items than one paper needs).

**Assessment composition:** ~6–8 items from the preceding 3 levels. Shows the
score and then the answer key (every item with the learner's answer and the
correct one). Not counted toward progress (G4); store best score only.

## 6. Progress and unlock rules (G2, G5)

- All regions and nodes of a `published` planet are open (G2). `locked`
  planets cannot be entered; the map shows them.
- **Level done:** reached the last step. Replays allowed; done stays done.
- **Assessment:** best score kept; shown on the map; no effect on clears.
- **Region cleared:** best boss score ≥ 75. Shows the seal (`components/ui/seal.tsx`).
  Below 75: "Boss not defeated", retry without limit.
- **Planet complete:** every region cleared.
- No lifelines yet (G5); leave a seam (e.g. a `modifiers` field on the boss
  attempt) without implementing anything.
- Express world progress does **not** mark Lessons reader sections studied, and
  vice versa (separate concerns; confirm with owner if a link is wanted).

## 7. Storage (D10)

IndexedDB via Dexie (`lib/storage/db.client.ts`, currently version 8).

- Add version 9 with new stores, e.g.
  `worldNodes: "&id,regionId,planetId,updatedAt"` (done flag, best score,
  attempts count) and `worldAttempts: "&id,nodeId,finishedAt"` (one per
  assessment/boss attempt: seed, answers, per-item points, score, passed).
  Keep an in-progress attempt resumable (like `quizSessions`).
- Old Express progress may be wiped (D10). Express by-lesson progress lives in
  `lessonProgress`, which the **Lessons reader also uses**, so do not drop that
  store; just stop Express from writing it. Drop `collectionPractice` rows for
  removed collections if stage B did not.
- **Backups:** add the new stores to `lib/backup/stores.ts` (zod schemas) and
  `backup.ts`; old backups without them must import cleanly; new backups must
  round-trip. Add unit tests.

## 8. Routes and API

Read the Next.js routing guide first. Proposed:

| URL | Screen |
| --- | --- |
| `/express` | World map: planets, the current planet's regions, Word list and Grammar cards |
| `/express/hsk-1` | Planet view (if the map does not show regions inline) |
| `/express/hsk-1/r01` | Region path (levels, assessments, boss) |
| `/express/hsk-1/r01/l2` | Level player |
| `/express/hsk-1/r01/a1`, `/express/hsk-1/r01/boss` | Assessment / boss player |
| `/express/words`, `/express/grammar` (+ detail) | Supplementary material (D8), redesigned in file 04 |
| `/express/flagged` | Flagged material (keep) |

- Update `lib/express/routes.ts` (`expressBranches`, `isExpressPagePath`,
  `parseExpressResource`, `expressUrl`), `app/express/[[...path]]/page.tsx`,
  and the API route `app/api/corpus/express/[[...path]]/route.ts` (a `region`
  resource returning the authored region joined with source vocabulary
  records: Hanzi, printed pinyin, meaning, audio availability).
- Redirect `/express/lessons` and `/express/lessons/:n` to the matching region
  `/express/hsk-1/r0n` (permanent). Topics redirects are done in stage B.
- `sourceLink` / **Practise this** links in the Lessons reader
  (`components/lessons/practise-link.ts`, `lib/express/source-link.ts`) now
  point at the region (or the level that covers that section); keep the
  reverse **See in lesson** link from levels to the canonical book section
  when the step quotes source material.
- Service worker (`app/sw.ts`): cache the new API responses like the existing
  Express responses; the offline page must not break.

## 9. Code to retire

After the world ships: `ExpressLessons.tsx`, `ExpressLessonRunner.tsx`,
`StepEngine.tsx` (unless the level player reuses it; decide after reading it),
`use-express-lesson-progress.ts`, `lib/express/projection.server.ts` parts for
lessons, `generated/express-catalog.json` if unused, and the four-path
`ExpressPage.tsx`. Keep `GeChan.tsx`, `FloatingFunFact.tsx`, `StudyAid*`,
`WordGroups.tsx`, `GrammarIndex.tsx`/`GrammarDetail.tsx` (restyled in file 04).

## 10. Docs to update in the same PRs

- `PRODUCT.md`: Express Learn section rewritten (world, rules, D4 divergence
  rule scoped to Express, scoring, no speaking, no topics), source-fidelity
  section clarified that it binds the Lessons reader and corpus.
- `DESIGN.md`: via file 04.
- Move these handoffs to `docs/kanban/completed/` when the stage closes.

## Validation

See overview. In addition: unit tests for node ordering, scoring
(G8 mapping, rounding, pass mark), validator rules (scope violations caught,
allowlist honoured), backup round-trip, route parsing; component tests for the
level player and the boss result (pass/fail states); e2e: open map → region →
play a level → take the boss with a seeded paper → fail at <75 → retry → pass
→ seal appears; locked planet cannot be entered; old `/express/lessons/4`
redirects.
