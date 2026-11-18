# Express world v2, file 01: the Ge-chan sprite

Date: 2026-11-17. Read `express-world-v2-00-brief.md` first. Owner: "create
the sprite first using the advisor … the mascot's actual body should be
anime-like", and "make sure the sprite can be traced easily in this codebase".

## 1. What it is

Ge-chan is the protagonist and guide of the Express world (D5). Until now she
appears as the brand mark (`components/brand/BrandMark.tsx`: a sprout-eared
head peeking over a copybook practice cell) and as a small hover-pod companion
(`components/express/world/art/GeChanCompanion.tsx`, moods `neutral`, `cheer`,
`worried`). v2 gives her a **full anime-style body** used in the story, on the
planet landing, beside questions in the player, and at results.

The design is original. It keeps her brand identity so the mark and the body
read as the same character:

- **Sprout ears:** two leaf-shaped ear tufts (the mark's `earLeft` /
  `earRight` shapes) in leaf green `#3f8f6b` with sprout `#cfe9da` highlights.
- **Copybook motifs:** a practice-cell (田字格) pattern on her outfit or a
  carried copybook, grid green `#8fc0a6` rules, a cinnabar seal `#c8423b`
  charm, a brush.
- **Palette:** the brand ink only (`night #1f2a44`, `night-deep #141c2e`,
  `paper #ffffff`, `paper-warm #f4f4f0`, `leaf #3f8f6b`, `sprout #cfe9da`,
  `grid #8fc0a6`, `seal #c8423b`, `gold #e3b54f`, `glow #ffd27a`), plus a
  skin tone and its shade, declared once as named constants. No blue or purple.
  Also used: `#e8e5df` (the brand `rim`, skirt shade).
- **Anime-like:** chibi-to-anime proportions (large head, large expressive
  eyes with highlights, small nose and mouth, clean line art in `night`),
  cel shading with one shadow tone per colour; no gradients except soft cheek
  blush and the eye shine.
- **Not a copy** of any existing game or anime character (no floating
  companion from another franchise, no recognisable outfit or emblem).

## 2. Where it lives (traceable)

One folder, nothing else:

```
components/express/world/art/ge-chan/
  README.md              parts, moods, animations, usage, provenance
  GeChanSprite.tsx       the canonical sprite (React), props: ground, mood, label
  ge-chan-pose.css       mood poses (part swaps, arm and ear rotations); static
  ge-chan-sprite.css     idle and mood-entry motion, gated on motion settings
  parts.ts               the advisor's markup, verbatim, and the geometry constants
public/sprites/ge-chan/  static exports for docs and the design system
  ge-chan-{neutral,cheer,worried}.svg and their -night.svg variants (six)
```

- The **React component is the source of truth.** The static SVGs in
  `public/sprites/ge-chan/` are exported from it by
  `npm run sprites:export` (a script added with the sprite), never edited by
  hand, and are checked by a unit test that the export matches the component.
- Every part is a `<g data-part="…">`, so CSS, tests and later poses find a
  part by name. Required parts: `shadow`, `body`, `outfit`, `arm-left`,
  `arm-right`, `hand-left`, `hand-right`, `hair-back`, `head`, `face`,
  `eyes`, `eyelids`, `brows`, `mouth`, `blush`, `hair-front`, `ear-left`,
  `ear-right`, `prop` (brush or copybook), `seal-charm`, `neck`, and the
  wrappers `float` (the idle bob) and `figure` (the night rim).
- Each export's root carries `data-sprite="ge-chan"` and `data-mood`.
- The art log entry goes in
  `docs/kanban/completed/express-world-v2-18-11-2026/express-world-v2-art-log.md` (one line per advisor
  item: date, item, commit).

## 3. Geometry and states

- **viewBox `0 0 240 360`** (2:3, full body, feet at y ≈ 340, a ground
  shadow ellipse beneath). Readable at 96px tall; looks right up to 360px.
- **Moods** (swap `eyes`, `brows`, `mouth`, `ear-*` angle and arm poses, never
  the silhouette): `neutral` (calm smile, holding the brush), `cheer` (eyes
  closed in a smile, one arm raised, ears up), `worried` (brows up, small open
  mouth, ears drooping, hands together). Later, without a new silhouette:
  `talk` (mouth cycle) once speech bubbles need it; no voice.
- **Idle animation** (CSS on parts, only under
  `prefers-reduced-motion: no-preference` and Celebrations on): a slow float
  or breathe (3–4s), a blink every ~5s, a gentle ear sway, a brush or hair
  tip drift. **Mood entry:** a short hop for cheer, a small shrink-and-settle
  for worried (under 800ms).
- **Rest state:** reduced motion or Celebrations off shows the neutral
  resting picture of each mood; sparkles or effects that exist only during an
  animation are hidden at rest.
- **Accessibility:** decorative (`aria-hidden`) unless given a `label`;
  callers state the mood in words where it matters.

## 4. Process (CLAUDE.md "Complex SVG work")

1. **The advisor writes the SVG, CSS and keyframes as plain text,** one item
   per call: (a) the neutral full-body sprite with all parts and the idle
   animation; (b) the cheer and worried part swaps; (c) any fix a render
   shows. The implementer pastes it and does not redraw it; any change is
   made only for a defect a render shows, and is stated.
2. **Render before reporting:** production build on a spare port; screenshot
   at rest and frozen at several points of the idle loop and each mood
   entry; at 96px and 360px; on `night-deep`, on `paper` and on the light and
   dark app themes; and under reduced motion.
3. **One commit per item.**
4. Show the owner the renders before wiring the sprite into any screen.
   **Done:** the owner approved all three moods on both grounds (2026-11-17,
   live preview); merged in #56. Wiring follows the comp (file 02 §11).

## 5. Out of scope here

Wiring the sprite into screens (file 02), the talking animation, other cast
members, and replacing `BrandMark` or `GeChanCompanion` (they stay until the
v2 screens replace their uses).

## 6. As built (2026-11-17)

- **Hair is mint** (`#cfe9da`, shade `#8fc0a6`), the brand mark's sprout head
  colour; owner approved. Navy hair vanished on the world ground.
- **Shoes are leaf green**; the ground shadow is `night-deep` at 30% (shows on
  paper, invisible on `night-deep`; grounding on the world is decided in the
  landing comp).
- **Night ground:** a 3-unit paper-warm rim from an SVG dilate filter on
  `figure` (not a drawn path). If it stutters during the idle animation on a
  throttled phone, the advisor draws a single rim path instead.
- **Short neck:** at the owner's request the head groups are lowered 9 units
  (`GE_CHAN_HEAD_DROP`); a placement offset, the advisor's paths are unchanged.
- **Source of truth:** `parts.ts` holds the markup verbatim and
  `GeChanSprite.tsx` renders it; `npm run sprites:export` writes the six
  static files (three moods, paper and night), each embedding the pose CSS,
  and a unit test fails if they are stale.
- **Moods:** all three parts sets are drawn once; `data-mood` on the root and
  `ge-chan-pose.css` show the right face parts and set the poses. Arm poses
  are **rotations** of the drawn arms (cheer: right arm -118deg raising the
  brush; worried: arms ±36deg to the waist; ears ±10deg / ±30deg), not
  redrawn arms. These angles were the orchestrator's choice, not the
  owner's. The raised sleeve's first path takes the jacket stroke so the
  shoulder cap does not show.
- **Motion split:** `ge-chan-pose.css` is static (used by the exports);
  `ge-chan-sprite.css` holds the idle loop, the cheer hop with sparkles and
  the worried flinch, only under `prefers-reduced-motion: no-preference` and
  Celebrations on (both checked: no running animations otherwise). Sparkles
  are hidden at rest (opacity 0).
- **Palette:** the colours are literals in the advisor's markup (the values
  in §1 plus skin `#f6dcc8` / `#e9bfa6` and skirt shade `#e8e5df`), not named
  constants; only the rim colour is a constant (`GE_CHAN_RIM_COLOR`).
- **Tests:** `tests/unit/ge-chan-sprite.test.ts` (parts, rest state, ids,
  exports) and `tests/components/ge-chan-sprite.test.tsx` (labelling, a mood
  change keeps the drawn nodes, unique rim ids per sprite).
- **Precache:** `public/sprites/` falls inside the service worker precache, so
  the six exports (about 16 KB each) ship to every install; exclude the folder
  if that matters later.
- **Performance:** 60 fps with no long frames at 4x CPU throttle, DPR 3, in
  headless Chromium; not measured on a physical phone.
