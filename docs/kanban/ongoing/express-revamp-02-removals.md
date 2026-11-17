# Stage B: removals

Date: 2026-11-17. Read `express-revamp-00-overview.md` first.

Five removal groups. Keep each group in its own commit (B3 and B5 preferably
in their own PRs) so any one can be reverted. **Never edit corpus JSON under
`books/` for these removals**: hide content in the app's curation/rendering
layer so the canonical corpus, IDs and indexes stay intact (`AGENTS.md` source
safeguards). Learner records may be wiped (D10), so no data migration is
required, but code must not crash on stale records that reference removed
section IDs (filter them out when reading).

"Both" below means **both lesson presentations**: the Lessons reader in scroll
(full page) mode and in slides (paged) mode (`components/lessons/lesson-slides.ts`),
plus the current Express by-lesson runner until stage C replaces it.

## B1. Remove tone drill sections from lessons (both)

**Inventory (2026-11-17):** records with a `tone_drills` key:
`dc2-ec1-l01-pe02`, `dc2-ec1-l02-pe02`, `dc2-ec1-l03-pe02`. Each is printed
exercise 2 of the phonetics exercises ("唱读四声 Practice the four tones",
track 1-2) and holds only `id`, `number`, `prompt_zh`, `prompt_en`,
`track_indicator` and `tone_drills`, so hide the **whole exercise**, not just
the key. The rest of the phonetics exercise section stays. Re-run the inventory script below before
implementing; if more appear, include them.

```bash
python3 - <<'EOF'
import json,glob
for f in sorted(glob.glob("books/dc2-ec1/lessons/*.json")):
    def walk(o):
        if isinstance(o,dict):
            if "tone_drills" in o: print(f, o.get("id"))
            for v in o.values(): walk(v)
        elif isinstance(o,list):
            for v in o: walk(v)
    walk(json.load(open(f)))
EOF
```

**Where:** `lib/lessons/curation.ts` (`EXERCISE_INPUT_KEYS` lists
`tone_drills`; the predicate near line 303 checks `tone_drills`), the reader's
`components/lessons/SectionRenderer.tsx`, `LessonBody.tsx`, `lesson-slides.ts`,
`LessonMinimap.tsx` (section list/minimap must not show them), and
`components/express/ExpressLessonRunner.tsx`.

**Implement:** one exclusion list in a single module (e.g.
`lib/lessons/hidden-sections.ts`) keyed by canonical section ID with a reason,
consumed by the reader, slides, minimap, lesson progress counts and the Express
runner. Progress totals ("Step 1 of N", "x of y studied") must shrink
accordingly. Exercise numbering stays the printed numbers (a gap is fine; do
not renumber printed exercises).

**Note:** authored *tone practice* inside the new Express world (D4) is
allowed; this removal applies to the textbook's tone-drill sections only.
Tone practice in Express must be listening-based (B4).

## B2. Remove pair and group work (both)

**Known items (2026-11-17)** found by title:

- L2: "Work in pairs to practice spelling the syllables with the initials and finals."
- L2: "Ask each other questions."
- L3: "Ask each other's surnames and given names."
- L5: "Work in small groups. Ask about each other's families."

Every lesson also has one `classroom_activity` section (15 total:
`l01-s11` … `l09-s11`, `l04-s12`, `l10-s10`, `l11-s09` … `l15-s09`), already
partly filtered by `addClassroomSection` in `lib/lessons/curation.ts`
(it withholds items with no solo-usable model).

**Owner rule:** remove any activity that needs two or more people. If an
activity is essential to the lesson and can be done solo, keep it but remove
the "class activity" tag. **Remove all "class activity" / "Classroom activity"
naming** from the UI.

**Implement:**

1. Produce an inventory table (in the PR) of every `classroom_activity`
   section and every exercise whose instruction implies partners (search
   `title_en`/instructions for: pair, partner, each other, group, classmate,
   teammate, interview, ask your, role-play, 同桌, 两人, 小组, 互相, 同学). One
   row per item: ID, instruction, decision (remove / keep solo), reason.
2. Encode the decisions in the same exclusion module as B1 (item-level where
   needed; `addClassroomSection` already filters at item level).
3. Kept activities render as ordinary practice, not under a "Classroom
   activity" heading; drop the label from `SectionRenderer.tsx`
   (`ClassroomActivitySection`), `ExpressLessonRunner.tsx` (case
   `classroom_activity`), the minimap, i18n strings
   (`lib/i18n/messages.id.json`) and any badges. Do **not** confuse with
   `classroom_expression` ("Classroom expression" in
   `components/source/SourceContent.tsx`), which is a vocabulary category of
   classroom phrases; leave it unless the owner says otherwise.
4. The withheld-content notices ("Classroom-only activity items are withheld…",
   "This classroom activity contains instructions only…") should no longer
   appear for removed items; there is nothing to explain once they are gone.

## B3. Remove speaking platform-wide; replace with listening (G7)

On-device recognition is unavailable on many browsers, so the owner removed
speaking from the product. Remove every speaking/recording exercise and
replace it with a listening equivalent where the surface needs an item.

**Surfaces (2026-11-17):**

| Surface | Files | Replacement |
| --- | --- | --- |
| Quiz mode "Say it" (`speak`) | `lib/quiz/deck.ts` (`SpeakQuestion`, `mode === "speak"`), `lib/quiz/labels.ts` (`speak` label/description, `needsSpeech`), `components/quiz/QuizSetup.tsx`, `QuizGame.tsx`, quiz art for Say it (recently animated, `quiz.css`) | Remove the mode. "Listen and pick" already exists; do not duplicate it. Retire the Say it art and its CSS. |
| Express "Say it" step (Record button, "On-device only…") | `components/express/SayIt.tsx`, `ExpressLessonRunner.tsx` | Remove. Stage C uses listening items. |
| Exercise runner speaking | `components/exercises/SpeakingExercise.tsx`, `ExerciseRunner.tsx`, `components/speech/SpeakingStep.tsx` | Replace with a listen-and-choose item built from the same target (play target, pick the matching Hanzi/pinyin from distractors in the same lesson). |
| Speech recognition engine | `lib/speech/recognition.ts`, `lib/speech/match.ts`, `lib/speech/availability.ts` (recognition parts) | Delete once unused. Keep TTS/voice output (`speech.speak`, voice settings) — listening depends on it. |
| Stored quiz/attempt records with `speak` | `lib/backup/stores.ts` schemas, `quizResults`, `quizSessions` | Tolerate or drop old `speak` records; backups must still import. |
| Settings, Home, PRODUCT/DESIGN text, i18n | grep `Say it`, `speak`, `Record`, `microphone`, `recognition` | Remove copy and settings that only served speaking. |

**Update 2026-11-17: the owner decided to remove the tutor's voice input too.**
Originally kept: the AI tutor's dictation (`lib/tutor/dictation.client.ts`,
`whisper.worker.ts`, `TutorComposer.tsx`) is voice *input for chat*, not a
speaking exercise. Leave it unless the owner says otherwise; mention it in the
PR so the owner can decide.

**Do not confuse** speech recognition with the review card kind
`"recognition"` (`lib/review/fsrs.ts`, `lib/review/choices.ts`,
`lib/backup/stores.ts`, `ReviewPage.tsx` filter): that is a flash-card type
(see Hanzi, recall meaning) and stays.

Remove the microphone permission prompts and any `Permissions-Policy` /
manifest entries that existed only for recognition (check `next.config.*` and
headers). Update unit tests and e2e that covered speaking.

## B4. Listening replacements: shared item

Create (or reuse) one listening item primitive that stage C will also use:
play audio (bundled recording for bare pinyin, device voice for Hanzi, per
`DESIGN.md` rules), choose among 3–4 `ChoiceTile`s, instant feedback via
`ResultBand`, scored as 1 point. Tone listening (hear a syllable, pick the
tone) is a variant of the same primitive. Put it under `components/exercises/`
or `components/ui/` so stage C imports it.

## B5. Remove Specialized HSK topics (D7)

Remove the Topics path, its 40 essential sentences collection, the curation
data and every dependency.

**Files and dependencies (2026-11-17):**

- Data: `lib/express/curation/topics.json`, topic parts of
  `lib/express/curation/id.json` (Indonesian), any topic study-aid data.
  Keep `courses.json` only if stage C reuses it for planet config; otherwise
  remove it in stage C, not here.
- Routes/API: `lib/express/routes.ts` (`"topics"` branch,
  `courseTopics`, `topicEntries` resources), `app/express/[[...path]]/page.tsx`,
  `app/api/corpus/express/[[...path]]/route.ts`,
  `lib/express/projection.server.ts`, `lib/express/catalog.server.ts`.
- UI: `components/express/CourseTopics.tsx`, `TopicEntries.tsx`,
  `MaterialResults.tsx`, `MaterialSurface.tsx`, `MaterialToolbar.tsx`,
  `use-express-material.ts`, `ExpressPage.tsx` (the Topics card).
- Review: `lib/review/topic-sentences.client.ts`, `lib/review/auto-queue.ts`,
  `auto-queue.client.ts` (topic-sentence review cards were added in PR #36). Remove topic-sentence enrolment; existing
  `sentence:*` review cards created from topics may be wiped (D10) or left as
  ordinary sentence cards; pick one and say which.
- Flagged material: `components/express/FlaggedMaterial.tsx` — remove the
  topic category; flags pointing at topic entries are dropped.
- Home: any resume card or link into a topic.
- Tutor: `lib/tutor/system-prompt.ts` mentions HSK; remove topic references.
- Backups: `lib/backup/stores.ts` — `collectionPractice` and related records
  for topics; import must tolerate old backups that contain them.
- Docs: `PRODUCT.md` "Specialized HSK topics" bullets and 40-sentence text,
  `DESIGN.md` mentions, `docs/kanban/completed/express-learn-plan.md` stays as
  history (do not edit completed docs).

**Redirects:** `/express/topics` and `/express/topics/...` redirect to
`/express` (permanent). Read the Next.js redirects guide first.

**Accept when:** grep for `topics`, `topic-sentences`, `courseTopics`,
`topicEntries`, `40 essential` returns nothing outside history docs and the
redirect; Review, Flagged, Home and backups work with a fresh DB and with an
old backup imported.

## Validation

See overview. Tests to update/add: curation exclusion unit tests (hidden IDs
never appear, counts shrink), quiz deck tests without `speak`, backup import of
an old file containing `speak` results and topic records, redirect e2e, and a
reader e2e that L1–L3 contain no tone-drill section and L2/L3/L5 no pair work.
Screenshots of the affected lessons (scroll and slides) in the PR.
