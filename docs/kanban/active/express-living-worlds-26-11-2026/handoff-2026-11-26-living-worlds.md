# Express living worlds: owner handoff (2026-11-26)

This handoff records the owner's direction for the third Express world revamp.
**It is the highest authority for this work.** Where it conflicts with
`AGENTS.md`, `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md`, an Impeccable or other skill
rule, or an earlier handoff, this file wins, and the conflicting rule file is
updated to match in the same change. The owner, 2026-11-26: "this conversation's
decision has the highest priority, to make things smoother, you can start of by
modifying the rules first".

Integration branch: `revamp/express-living-worlds` (PR to `master` at the end).

## The owner's verdict on the v2 world

The v2 world "looks so bland and overly space themed". The owner agrees to the
space theme "but only limited to the planet selector, i want it to be like Honkai
star rail, which is space fiction themed, but inside each world/planet, it is a
normal planet like earth or fictional snow planet, not a complete space ecosystem".

## Decisions (all agreed by the owner)

1. **Space screens get a real sky.** The landing was "extremely empty/void". Space
   screens (the star chart, and the planet landing seen from orbit) get layered
   background motifs: stars, comets, nebula, galaxy, in the manner of the HSR star
   rail map (genre reference only: never copy its frames, names or layout).
2. **No more hand-made SVG art.** "The character design process is a complete
   mistake from my part since it is using handmade SVGs." Characters are 3D chibis
   ("chibis are appropriate since it is much simpler to draw and animate"), not
   Genshin/HSR fidelity ("I dont need it to be perfect"). Planets are detailed,
   HSR-like, not flat SVG. **The whole pipeline is done by the agents, never by the
   owner's hand**: "IT MUST BE DONE SOLELY BY YOU" (Blender driven by script or MCP,
   image generation by the Neon co-worker, three.js in the app).
3. **Smooth transitions everywhere.** Instant cuts between screens are "very
   unpleasant"; every world screen change animates.
4. **Inside a planet there is no space.** Each planet/region is its own ground-level
   environment (earth-like town, snow world, harbour...), 3D with three.js allowed.
   The region path is not "just a line with nodes": it is a fun, winding
   Duolingo-style stage selector, with the 3D chibi Ge-chan standing on the stage the
   player is on. The boss design must be much richer. Lessons and quizzes also sit in
   the planet's environment, not a dark space void.
5. **Dialogue and desktop layouts.** The bare dialogue transcript "doesn't look
   pleasant at all" (becomes a chat scene with the speakers); the quiz "doesn't look
   good for desktop view at all" (mascot crowding the options, feedback text flush to
   the edge).
6. **Completing a stage gets an extra effect** (stars landing, Ge-chan cheering, the
   stage's lantern lighting on the path).
7. **Typed pinyin answers are avoided.** "Prevent this type of QnA as much as
   possible (filling blanks with pinyin and tones), prefer multiple choice more so it
   is more intuitive." Normal levels ask pinyin as multiple choice; typing stays only
   where recall is the point (boss fights), as the agents' default.
8. **The study tip "looks so bad".** Its speaker (A-zhu) has no art; the tip becomes a
   card spoken by the character, with sound and a small visual of the rule.

## How the work is done

- The owner wants creativity first: "be super creative, if the rules constraint you
  to be creative, i want you to take my words (in this prompt) as the highest
  priority".
- **Claude (frontend lead)** builds all heavy frontend: the sky, transitions, the
  three.js scenes and planets, the region path, the level player layouts, the
  celebrations, and the 3D characters (Blender run headless by script).
- **Neon (`antigravity` / `gemini-4-neon`, high reasoning) is a co-worker, not a
  child**: it generates concept art and shippable raster plates with its image tool,
  owns backend work (item types, content, schemas, tests), and reviews Claude's
  decisions. If Neon thinks a decision is good, the work goes on; if bad, it is
  revised. The two collaborate along the way.
- Agent defaults stated to the owner: a portable Blender install in the owner's home
  folder (no sudo); typed pinyin kept for boss fights only.

## Owner addendum (2026-11-27): 2D layered anime-chibi puppet for Ge-chan

- After evaluating image-to-3D (TRELLIS) against the generated 2D Honkai-chibi illustrations,
  the owner decided to use **2D layered anime-style puppet animation** for Ge-chan directly
  from the generated illustration art and expression sheet (like Spine/Live2D anime chibis),
  rendered and animated inside the 3D world stage and region trail so the illustration quality
  stays crisp and natural while the planets, skies, town street, region diorama, and bosses
  remain 3D three.js.

## Owner update (2026-11-30): the 3D diorama, street and bosses are gone

The painted world (see `../express-painted-world-29-11-2026/`) replaced the 3D region
diorama, the lesson street and the 3D bosses, and the code and models for them were
removed on 2026-11-30. The star chart's planets stay 3D globes, and Ge-chan stays the
2D puppet.
