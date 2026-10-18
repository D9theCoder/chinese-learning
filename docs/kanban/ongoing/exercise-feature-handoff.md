# Exercise scoring and speaking handoff

Research and import date: 2026-10-18. Status: scoring, speaking, storage, and
validation implemented; the supplied key now enables 22 of 94 exercise-section
records across chapters 1–15. The 72 remaining exercises and 31 phonetics records
retain their prior behavior; chapter 16 is excluded.

Current coverage and unresolved content are recorded in the
[answer-key handoff](exercise-answer-key-handoff.md) and
[lesson evidence](../../evidence/answer-keys/README.md).
Sections 1–5 below preserve the pre-implementation investigation and proposed
design, not a description of the current UI or corpus.

## Historical investigation summary — before implementation

The original investigation found free-text responses without a scoring pipeline
or supplied corpus keys:

- All 94 lesson exercises in `type: "exercise"` sections have **zero supplied
  answers**. 47 carry `answer_status: "not_provided"`; the other 47 have no
  answer fields. Every existing `answer` and item `answer` value is `null`.
- 74 of 94 exercises are prompt-only: no items, options, rows, pictures, or
  sub-activities. Only 16 contain item data (111 item records), and only 22
  have `prompt_en`.
- The reader renders one generic textarea for the whole exercise
  (`components/exercises/ExerciseResponse.tsx`) and labels the saved result
  ungraded. It does not collect per-blank or per-item responses.
- No microphone or speech-recognition code exists. `lib/express/speech.ts`
  is text-to-speech only and explicitly excludes microphone input.
- Listening exercises have no usable audio: exercise sections contain no
  `audio` object, and all 31 phonetics sections say `audio.available: false`.
- Current curation hides 70 of 94 exercises from Learning as unavailable
  (59 prompt-only, 6 image-dependent, 5 listening-dependent). Only 17 are core
  and 7 optional.

Scoring is therefore primarily a **content-authoring problem**, not a UI
problem. A 0-100 score is only defensible after answer keys and per-item
structure exist and the product owner authorizes app-authored keys. Speaking
recognition is a separate capability that currently conflicts with the stated
"no microphone or speech-recognition feature" policy and with the local-first
privacy stance if it uses the browser's default cloud recognizer.

## 1. Current state

### 1.1 Corpus inventory

Source: `books/dc2-ec1/lessons/l01.json`–`l15.json`.

| Metric | Count |
| --- | --- |
| Exercise objects in `type: "exercise"` sections | 94 |
| Exercise objects in `type: "phonetics"` sections | 31 |
| Exercise-section objects with supplied answers (non-null) | 0 |
| Exercise-section objects with `answer_status` | 47 |
| Exercise-section objects with no answer fields | 47 |
| Exercise-section objects with `items` | 16 (111 item entries) |
| Prompt-only exercise-section objects | 74 |
| Exercise-section objects with `prompt_en` | 22 |
| Exercise sections with an `audio` object | 0 |
| Phonetics sections with usable audio | 0 of 31 |

Exercise types in exercise sections:

| `exercise_type` | Count | Itemized | Typical response |
| --- | --- | --- | --- |
| `drills` | 21 | 7 (73 items) | read aloud, write pinyin |
| `fill_in_the_blank` | 15 | 1 (8 items) | choose/insert a word |
| `speaking` | 14 | 1 (2 items) | free spoken response |
| `dialogue_completion` | 12 | 5 (18 items) | complete blanks/turns |
| `rewriting` | 7 | 2 (10 items) | transform sentences |
| `sentence_completion` | 7 | 0 | complete sentences |
| `other` | 5 | 0 | games, surveys, drawing |
| `writing` | 5 | 0 | short composition |
| `sentence_rearrangement` | 4 | 0 | reorder words |
| `table_completion` | 2 | 0 | fill table cells |
| `matching` | 1 | 0 | pair Hanzi and pinyin |
| `comprehension` | 1 | 0 | answer picture questions |

Per lesson:

| Lesson | Exercises | Itemized | Prompt-only | Has `prompt_en` |
| --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 0 | 1 |
| 2 | 4 | 2 | 0 | 4 |
| 3 | 4 | 2 | 2 | 4 |
| 4 | 8 | 5 | 1 | 8 |
| 5 | 5 | 1 | 4 | 5 |
| 6 | 6 | 2 | 4 | 0 |
| 7 | 7 | 1 | 6 | 0 |
| 8 | 7 | 1 | 6 | 0 |
| 9 | 7 | 0 | 7 | 0 |
| 10 | 8 | 1 | 7 | 0 |
| 11–15 | 37 | 0 | 37 | 0 |

Lessons 9–15 are almost entirely a prompt and number. Their questions must be
transcribed before they can be shown per item or scored.

### 1.2 Current curation

`lib/learning/curation.ts` classifies each exercise
(`classifyExercise`, lines 193–202; `EXERCISE_INPUT_KEYS`, lines 23–45):

- unavailable if the prompt contains 听/listen or 看图/pictures;
- unavailable if no recognized input structure is present;
- optional for personal (`你`/you) speaking, writing, and other tasks, and for
  dictionary lookups;
- core otherwise.

Measured by running `buildLearningPlan` over all 15 lessons:

| Classification | Count |
| --- | --- |
| Core | 17 |
| Optional | 7 |
| Unavailable | 70 |

This is why some lessons show no exercise form at all in Learning mode: most
records are withheld before they reach `ExerciseSection`. Original source mode
still shows them.

### 1.3 Current UI and persistence

- `components/lessons/SectionRenderer.tsx:139` maps each exercise in
  `section.content.exercises` and renders its prompt through generic
  `SourceContent`.
- If an ID exists, `ExerciseResponse` renders **one textarea**
  (`components/exercises/ExerciseResponse.tsx:9`) with the help text "You can
  number your answers to match the source questions". There is one save
  action, no per-item input, no comparison, and no score.
- A completed response is written with `grading: "ungraded"`
  (`ExerciseResponse.tsx:44-80`).
- `ExerciseAttempt` stores only `answer: string` plus ID/timestamps/completed
  (`lib/storage/db.client.ts:13-21`). Dexie is at version 5.
- Backup validation pins `grading` to the literal `"ungraded"` and is `.strict()`
  (`lib/storage/export-import.ts:68-78`); the backup `schemaVersion` is `1`.
- `app/api/corpus/exercises/[exerciseId]/route.ts` serves one canonical record
  by ID and exposes only `answer_status`; the repository lookup only accepts
  `type: "exercise"` or `"phonetics"` (`lib/corpus/repository.ts:357-367`).

### 1.4 Audio and speech

- TTS uses `speechSynthesis` with local Mandarin voices
  (`lib/express/speech.ts`, `components/express/Pronunciation.tsx`).
- No `SpeechRecognition`, `getUserMedia`, `MediaRecorder`, or microphone
  permission handling exists anywhere in `app/`, `components/`, or `lib/`.
- `PRODUCT.md:215` states: "No microphone or speech-recognition feature is
  required."
- Textbook audio is not mounted. `docs/kanban/reference/corpus-reconciliation.md` records that
  the original PDF, HTML overview, licensed audio, and diagrams are absent.
  Device TTS is explicitly labeled as an aid, not source audio.

### 1.5 Policy constraints that block scoring today

From `PRODUCT.md`:

- "Do not invent textbook pronunciations, source translations, audio, answer
  keys, illustrations, HSK levels, or claims of verified transcription."
  (lines 84–86)
- "Save exercise responses only under existing canonical IDs. Missing answer keys
  mean personal ungraded practice." (lines 95–96)
- Express audio policy says no microphone or speech recognition is required
  (lines 209–215).
- `DESIGN.md:519` says "Exercise saves remain explicitly ungraded."

Scoring and speaking therefore require explicit owner decisions and doc
updates. They cannot be slipped in as an internal refactor.

## 2. What must be decided before implementation

1. **Answer-key provenance.** Are keys taken from an actual printed/instructor
   key, or authored by the owner/teachers? Product text forbids presenting
   invented answers as textbook keys. Recommended: add `answer_provenance` with
   values `source`, `owner_authored`, `derived`, and verify/review flags, exactly
   like source translation provenance.
2. **Which exercises are scorable.** Not every exercise can have one correct
   answer. Recommended split:
   - scorable: matching, fill-in-the-blank with options, table cells,
     sentence rearrangement, drills with written pinyin/number answers;
   - accepted-answer scorable: dialogue completion, rewriting, sentence
     completion (multiple accepted strings required);
   - self-rated only: open writing, personal speaking, `other`;
   - unavailable: image-dependent without assets, listening without audio.
3. **Exposure of keys.** Client-side scoring keeps offline capability but sends
   answer keys to the browser. The corpus is already private and learner data is
   local; cheating is not a threat model. Recommended: client-side scoring.
4. **Speaking goal.** Is the requirement "did the learner say the expected
   content?" or "how good is their pronunciation/tones?" These need different
   technology. Transcript recognition cannot judge tones or pronunciation; a
   phoneme/forced-alignment model or a cloud pronunciation-assessment API can.
5. **Audio rights.** Listening scoring needs mounted audio. Device TTS is not a
   substitute for source audio and must not be labeled as such.
6. **Scores and progress.** Recommended: scores remain personal practice and do
   not automatically mark sections studied, enroll review cards, or change
   handwriting progress.

## 3. Target design

### 3.1 Corpus data contract

Add fields at exercise and item level. The canonical lesson schema currently
types `content` as an unrestricted object, so this is additive, but it needs
validator and importer-doc updates.

```json
{
  "id": "dc2-ec1-l04-ex02",
  "exercise_type": "fill_in_the_blank",
  "number": 2,
  "prompt_zh": "选择适当的词语填空",
  "prompt_en": "Choose the proper words to fill in the blanks.",
  "options": ["吗 ma", "呢 ne", "什么 shénme", "哪 nǎ", "谁 shéi"],
  "answer_status": "provided",
  "answer_provenance": "owner_authored",
  "scoring": { "mode": "exact_items", "pinyin": "toneless" },
  "items": [
    {
      "id": "dc2-ec1-l04-ex02-i01",
      "number": 1,
      "prompt_zh": "我学习汉语，你（ ）？",
      "prompt_pinyin": "Wǒ xuéxí Hànyǔ, nǐ ( )?",
      "answers": ["呢"],
      "explanation_en": "Use 呢 to return the question."
    }
  ]
}
```

Rules:

- Keep exercise IDs. Add stable item IDs, e.g. `...-iNN`, for per-item attempts.
  Do not rename existing IDs.
- `answers` is an array of accepted normalized strings for one blank/cell.
- `answer_status`: existing `not_provided` remains; add `provided`.
- `answer_provenance`: `source`, `owner_authored`, `derived`. Never claim
  `source` without evidence.
- `scoring.mode` values: `exact_items`, `multi_blank`, `matching`, `ordering`,
  `table`, `transcript_match`, `self_rated`, `none`.
- For listening, add the existing audio metadata shape (`track_indicator`,
  `available`, `asset_uri`, `note`) to the exercise or section and mount the
  licensed files outside `public/` if private hosting is required.
- Validation in `scripts/validate_corpus.py` should reject: a scorable exercise
  with no non-empty `answers`; duplicate item IDs; `answer_status: provided`
  with empty answers; `scoring` without `answer_provenance`.

### 3.2 Scoring semantics (0–100)

New pure module `lib/exercises/scoring.ts`, versioned and deterministic. No
network or model calls in v1.

Definitions:

- `maxPoints`: one point per blank/cell/pair/ordered token item, or explicit
  weights in the exercise record. Items are equal weight by default.
- `earnedPoints`: sum of item scores. A multi-blank item earns
  `correct blanks / total blanks`; a matching item earns one point per correct
  pair; a table earns one point per empty cell answered correctly.
- `score`: integer 0–100:
  - `earnedPoints === 0` → 0.
  - `earnedPoints === maxPoints` → 100.
  - otherwise `Math.min(99, Math.round(100 * earnedPoints / maxPoints))`.
  This avoids reporting 100 when a strict comparison did not match.

Normalization:

- Free text: NFKC, trim, collapse whitespace, case-fold Latin, strip terminal
  punctuation. Do not convert simplified/traditional or rewrite Hanzi.
- Pinyin: accept tone marks, numeric tones (`ma1`), and optionally toneless
  input. Reuse `normalizePinyin` (`lib/corpus/content.ts:19`) for the lenient
  mode; it strips tone marks and keeps `ü`. A strict mode must compare tone
  numbers per syllable.
- Do not use fuzzy matching or LLM judgment in v1. `rewriting` and
  `sentence_completion` need an explicit accepted-answer set; otherwise they
  remain self-rated.

Per-type rules:

| Type | Rule |
| --- | --- |
| `matching` | One point per correct Hanzi/pinyin pair |
| `fill_in_the_blank` | One point per blank; accepted alternatives supported |
| `table_completion` | One point per blank cell; prefilled cells ignored |
| `sentence_rearrangement` | Exact token order; optional partial credit only if product explicitly chooses it |
| `dialogue_completion` | One point per blank/turn, accepted alternatives |
| `rewriting` / `sentence_completion` | Exact normalized accepted set; no generated alternatives |
| `drills` (written pinyin) | Pinyin normalization; tone mode configured per exercise |
| `comprehension` | Accepted answers only; picture-dependent items require assets |
| `speaking` | Transcript content match, or self-rating fallback |
| `writing` / `other` | Self-rating or ungraded text; never a correctness score |

Attempt model:

```ts
type ExerciseAttempt = {
  id: string;
  exerciseId: string;
  answer: string;              // keep for legacy/free-text
  createdAt: string;
  updatedAt?: string;
  completed: boolean;
  grading: "ungraded" | "scored" | "self_rated";
  score?: number;              // 0-100
  maxPoints?: number;
  earnedPoints?: number;
  responses?: { itemId: string; value: string | string[] }[];
  itemResults?: {
    itemId: string;
    correct: boolean;
    earned: number;
    max: number;
    transcript?: string;
  }[];
  evaluatorVersion?: string;   // e.g. "v1"
  corpusRevision?: string;     // prevents silent rescoring after corpus edits
};
```

Keep drafts (`completed: false`) separate from submitted attempts, as the
current component already does. A submitted attempt is immutable; editing starts
a new draft. Best score is derived by query, not a new store.

### 3.3 UI

Replace the single textarea for scorable exercises with an
`ExerciseRunner` that dispatches on `exercise_type`:

- per-item fields with visible labels and source numbering;
- choice/option controls for fill-in-the-blank;
- pair selectors for matching;
- ordered token controls for rearrangement;
- table inputs for table completion;
- one primary **Check answers** action, then per-item feedback and a score panel;
- one **Save attempt** action after checking (or explicit submit), with retry;
- a **Practice again** action that starts a new draft;
- legacy/free-text fallback for unscorable exercises, retaining the current
  ungraded save behavior and wording;
- no answer reveal before submission; after submission show accepted answers
  and explanations where supplied.

Design constraints from `DESIGN.md`: 44px controls, visible labels, control
boundaries, success/warning/error semantics, no motion dependence, no false
precision. A score is feedback, not a review rating; do not reuse FSRS ratings.

### 3.4 Speaking module

Two distinct capabilities must be kept separate:

1. **Prompt/playback**: exercise prompt plus optional device TTS model.
2. **Recognition/scoring**: microphone capture and transcript comparison.

Recommended rollout:

**Tier A — universal fallback (v1 speaking).**
- Prompt, optional model answer, optional self-recording with local playback
  (`MediaRecorder`), then learner self-rating (0–100 or bands). No upload, no
  automatic correctness claim. Works offline except prompt loading already
  required.
- Label: "Self-rated speaking practice. Audio is not sent to a server."

**Tier B — browser local recognition (experimental).**
- Use `SpeechRecognition` with `processLocally = true`, `lang = "zh-CN"`, and
  `SpeechRecognition.available({ langs: ["zh-CN"], processLocally: true })` /
  `install()` for the language pack.
- If local processing is unavailable, do **not** silently fall back to the
  default server recognizer. Explain the limitation and offer Tier A.
- Never request microphone permission until the learner presses a record
  button; stop recognition on navigation/unmount.
- Score only **content match**: normalize the transcript and each accepted
  answer, compute character-level Levenshtein similarity, take the best match.
  `itemScore = exact ? 100 : round(100 * similarity)`; display it as
  "content match estimate". Do not claim tone or pronunciation accuracy.
- Show the transcript and let the learner edit it before checking (recognizer
  errors are common); store the edited transcript, not raw audio.

**Tier C — pronunciation scoring (only with explicit owner approval).**
- Requires phoneme-level assessment or a cloud pronunciation API; not provided
  by the Web Speech API transcript.
- Cloud recognition sends audio off-device; it needs privacy/consent copy,
  retention rules, cost, and likely a backend. It conflicts with the current
  local-first product posture.

Do not use ASR `confidence` as the score. It is engine-specific and poorly
calibrated across devices.

### 3.5 Listening

Listening exercises ("听读辨调", "听读下面的音节", etc.) cannot be attempted
until audio exists. Options:

- mount licensed source audio and score typed answers against keys;
- if audio is unavailable, keep the exercise visibly unavailable; do not
  substitute device TTS while presenting it as source listening.

## 4. Implementation plan

### Phase 0 — authorization and content

- Owner decides answer-key provenance, scorable scope, speaking goal, audio
  rights, and whether scores affect progress (recommended: no).
- Update `PRODUCT.md` and `DESIGN.md` before code if policy changes.
- Transcribe missing exercise statements/items for 74 prompt-only records;
  add stable item IDs; supply images for image-dependent tasks or keep them
  unavailable.
- Author/import accepted answers with provenance and review status; add
  explanations only when verified.
- Gate: every scorable exercise has non-empty answers for every scored item.

### Phase 1 — schema, validation, storage

- Update `docs/kanban/reference/importing-hsk-content.md` with the new fields.
- Extend `scripts/validate_corpus.py` checks; run `npm run corpus:check`.
- Add app types in `lib/exercises/types.ts`; `content` is already generic, so no
  generated-type change is expected.
- Dexie version 6 migration for indexed fields only; preserve all existing rows.
- Backup schema: accept old `schemaVersion: 1` and `grading: "ungraded"` rows;
  export the new grading union. Decide whether to bump the backup version or
  keep v1 with optional additive fields; if bumping, keep v1 import.
- Gate: old backups restore; v5 database upgrades without data loss.

### Phase 2 — scoring engine and scorable UI

- Implement normalization and evaluators behind a versioned pure module.
- Render per-item inputs and results; keep textarea fallback.
- Store submissions with score, per-item results, revision, evaluator version.
- Add a "Score" summary to the exercise and a retake action.
- Gate: deterministic unit fixtures; reload and export/import round trip;
  unscorable exercises remain ungraded.

### Phase 3 — speaking

- Add `lib/speech/recognition.ts` capability adapter with explicit states:
  unsupported, permission denied, no speech, network, language pack missing,
  available, recording, result, error.
- Implement Tier A first, then Tier B behind feature/capability detection.
- Gate: no microphone request without a click; no cloud fallback without
  explicit consent; unsupported browsers get a usable self-rating path.

### Phase 4 — listening

- Add licensed audio loading/player and exercise audio metadata.
- Score typed answers only; do not expose transcripts before submission.
- Gate: audio-unavailable exercises stay unavailable and are not scored.

### Phase 5 — QA and rollout

- Accessibility: labels, focus order, live results, 200% text, keyboard-only.
- Browser matrix: Chromium phone/desktop, WebKit where available, plus a real
  Android device for microphone and language packs.
- Offline: client-side scoring works from cached lesson data; recognition only
  when the local language pack is installed.
- Update `docs/kanban/reference/implementation-status.md`, acceptance evidence, and design notes.

## 5. Required tests

Unit:

- normalizer: punctuation, whitespace, NFKC, `ü`/`v`, tone marks vs numeric
  tones, simplified/traditional not converted;
- scoring: exact, accepted alternatives, partial blanks, matching pairs, table
  cells, rearrangement order, 0 and 100 boundaries, idempotence, evaluator
  version changes do not silently rescore old attempts;
- transcript similarity: exact, near, unrelated, empty, multiple alternatives.

Storage and backup:

- v5 → v6 migration preserves old attempts and all other stores;
- old `grading: "ungraded"` backups import;
- new scored attempts round-trip through export/import;
- strict schema rejects malformed scores while accepting legacy shapes.

Components/e2e:

- each scorable type renders one input per item and saves without a textarea
  fallback;
- check answers shows per-item correctness and a 0–100 score; retake creates a
  new draft;
- unscorable exercises keep the ungraded textarea and wording;
- speaking permission denial, unsupported browser, missing language pack, and
  successful local transcript flow;
- no microphone use before explicit action; navigation stops recording;
- listening unavailable state is visible and not scored.

Corpus:

- validator rejects scorable items without answers, duplicate item IDs, and
  missing provenance;
- all existing IDs and source order remain unchanged.

## 6. Acceptance criteria

- An exercise with a complete key returns a deterministic integer 0–100;
  identical responses and revisions produce identical results.
- 100 appears only when every scored point is earned; partial attempts are
  visibly partial.
- Per-item responses and results persist across reload, export, and restore.
- Existing ungraded attempts and old backups remain readable.
- No answer key is invented or labeled as textbook content without provenance.
- Speaking can be practiced on every supported browser; automatic transcript
  scoring appears only where local recognition exists, is labeled as content
  match, and never claims tone/pronunciation accuracy.
- Listening exercises without source audio are not scored.
- Scoring does not automatically complete sections, enroll review cards, or
  alter handwriting progress.

## 7. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| 74 prompt-only exercises lack questions | Cannot render or score | Transcribe first; do not fabricate items |
| No answer keys anywhere | Cannot score at all | Owner-authorized key authoring with provenance; or keep ungraded |
| App-authored keys conflict with `PRODUCT.md` | Policy violation | Explicit owner decision and doc change before code |
| Pronunciation scoring is not possible from transcripts | Misleading scores | Label content match; self-rating fallback; defer pronunciation assessment |
| Browser recognition is cloud-based by default | Privacy violation, offline failure | Require `processLocally`; no silent cloud fallback |
| `zh-CN` on-device pack unavailable | Feature unavailable on many devices | Capability check + Tier A fallback |
| ASR accuracy, accents, microphone quality | Unfair scores | Editable transcript, retry, no high-stakes claims |
| Client-side answer keys | Keys visible in browser | Accept for a private practice app; server checking would break offline |
| Audio assets absent/unlicensed | Listening impossible | Mount licensed audio or keep unavailable |
| Backup/schema growth | Migration bugs | Additive migration, legacy import tests |
| Arbitrary 0–100 thresholds | False precision | Show earned/max, use exact-credit rules, explain scoring |

## 8. Open questions

1. Who owns answer-key authoring and review, and may app-authored keys exist?
2. Should keys be exposed to the client for offline scoring?
3. Which exercise types must be scorable in the first release?
4. Is speaking required to assess pronunciation/tones, or only content?
5. Are textbook audio and images available with hosting rights?
6. Should scores be visible outside the exercise, and do they affect progress?
7. Should learners be allowed to retry indefinitely, and is the best score
   retained?
8. How should a corpus/answer revision invalidate an old score?

## 9. Evidence and references

Repository:

- `books/dc2-ec1/lessons/l01.json`–`l15.json` (inventory above).
- `lib/learning/curation.ts` (classification and withheld reasons).
- `components/lessons/SectionRenderer.tsx` and
  `components/exercises/ExerciseResponse.tsx` (single textarea).
- `lib/storage/db.client.ts` and `lib/storage/export-import.ts` (attempt and
  backup contracts).
- `lib/corpus/content.ts` (`normalizePinyin` strips tone marks).
- `PRODUCT.md`, `DESIGN.md`, `docs/kanban/reference/implementation-status.md`,
  `docs/kanban/reference/corpus-reconciliation.md`, `docs/kanban/reference/importing-hsk-content.md`.
- `app/api/corpus/exercises/[exerciseId]/route.ts`,
  `lib/corpus/repository.ts`.

External:

- [MDN: Using the Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API)
  — server-based recognition is the default; `processLocally`, language packs,
  `available()`/`install()`, and quality levels.
- [MDN: SpeechRecognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
  — limited availability; not Baseline.
- [Chromium: Intent to Ship on-device Web Speech API](https://groups.google.com/a/chromium.org/g/blink-dev/c/VNOook2dbmHM/m/cz7ZnL59AAAJ)
  — on-device processing keeps audio and transcripts off third-party servers.
- [MDN on-device explainer](https://github.com/WebAudio/web-speech-api/blob/main/explainers/on-device-speech-recognition.md)
  — privacy and latency rationale for local recognition.
