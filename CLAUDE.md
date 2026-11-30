# CLAUDE.md

All repository rules live in [AGENTS.md](AGENTS.md) and apply in full here: project
structure, build and test commands, coding style, commit and pull request rules,
source safeguards, and UI guidelines (read `DESIGN.md` and `PRODUCT.md` first).

@AGENTS.md

## Advisor use

The advisor is a stronger reviewer that sees the whole conversation. It takes no
parameters, so what it can act on is what is already in the transcript.

- Call it before committing to an approach on any multi-step task, and again before
  calling the work done. Make the work durable first (files written, changes committed
  when committing is authorized).
- Show it the real code first. Read or print the current files before the call, so its
  answer fits what exists rather than what it guesses.

### Express world art (painted, owner direction 2026-11-29)

Hand-drawn SVG characters and planets are retired for the Express world (see the
active handoff in `docs/kanban/active/`). Icons and small UI glyphs stay SVG.

**Painted art everywhere.** Every chapter of every world has its own painted set
(backdrop, ground, landmark, props, boss). An image model paints it
(`MiniMaxAI/MiniMax-H3-Image` on Colab, whose community licence excludes the EU,
UK, South Korea and the US for the model and its outputs: raise it again before
publishing or public hosting); the prompts, matting and packing are in
`scripts/art/h3_colab/`. PixiJS draws the trails and chapter maps into three.js's
WebGL context, so never destroy the PixiJS renderer, and send every PixiJS call that
touches the GPU through `painted/pixi-host.ts`. There is no 3D fallback (the earlier
3D Lantern Haven was removed on 2026-11-30); rules 1 and 2 apply only to the 3D planets.

1. **The co-worker draws the concepts** for 3D work. The Neon co-worker (Antigravity
   `gemini-4-neon`) generates concept sheets and raster plates with its image tool.
   Treat it as a peer: ask it to review direction and milestones, and revise when it
   objects with a reason.
2. **The agents build the 3D.** Claude or the Neon co-worker, whichever holds the
   item, builds characters and props as chibi GLB models from Python scripts run in
   headless Blender (`scripts/art/`), never by hand in a GUI, and the other reviews
   the renders. The owner does no modelling. Toon shading, outlines and lighting live
   in three.js. Planets, skies and environments are three.js scenes, shaders and canvas.
3. **One item per commit.** One character, boss, planet or environment per commit, so
   a bad one can be reverted alone. Keep every raster's provenance.
4. **Render before reporting.** Typecheck and lint do not show a misplaced shape.
   Build, serve a production copy on a spare port, and screenshot at rest and mid-
   animation. Canvas and WebGL ignore `document.getAnimations()`, so every scene takes
   an injectable clock and a frozen `?worldClock=T` style hook for screenshots. Check a
   phone and a desktop width, both app themes, and reduced motion (one static frame).
5. **Rest state matters.** Anything that appears only during animation (sparkles,
   halos, trails) is hidden at rest and under reduced motion.
6. **Budget the weight.** Lazy-load three.js scenes, run one WebGL canvas at a time,
   give each scene a still image fallback (no WebGL, reduced motion, Celebrations
   off), and keep `public/world/` out of the service-worker precache.

### Practical notes

- Do not stop a dev or production server you did not start. Use a spare port for your own
  checks (for example `PLAYWRIGHT_PORT=3112`) and stop it by process id; a `pkill -f` with
  the port in the command line can kill your own shell.
- Rebuilding while a user's server runs on the same `.next` folder breaks its styles.
  Tell the user to restart theirs.
- The WebKit e2e project is opt-in (`PLAYWRIGHT_WEBKIT=1`) and is emulation, not a real
  Safari check. Report it as such.
