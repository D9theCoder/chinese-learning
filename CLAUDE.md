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

### Complex SVG work (icons, illustrations, animation)

Hand-drawn geometry and keyframe timing are where unaided attempts go wrong, so the
advisor writes the SVG and the implementer places it.

1. **The advisor writes the SVG, CSS and keyframes as plain text.** The implementer
   pastes it into the codebase and does not redraw or "improve" it silently. Change
   something only when a render shows a defect, and say what changed.
2. **One small item per call.** A whole icon set or all eight quiz illustrations in a
   single call times out. Use one icon, or one illustration, per call (two at most when
   they are simple). Do the rest in order.
3. **Give it the constraints before asking:** the 24-unit grid, 2px round strokes in
   `currentColor` and the accent rule in `DESIGN.md` for icons; the 120 by 72 viewBox,
   existing class names and the hover/focus/pressed trigger for quiz art; the CSS
   variables to use rather than literal colours; and the data-part names the icon
   gestures in `components/icons/icons.css` depend on.
4. **Render before reporting.** Typecheck and lint do not show a misplaced shape.
   Build, serve a production copy on a spare port, and screenshot the result at rest and
   mid-animation. Freeze animations with
   `document.getAnimations().forEach(a => { a.pause(); a.currentTime = T; })` and capture
   a few times through the loop. Check light and dark themes, a small size, and
   reduced motion (the art must sit at its resting picture).
5. **Rest state matters.** Anything that appears only during animation (seals,
   sparkles, halos) must be hidden at rest, because the quiz history ticket and the
   resting tile show the resting art.
6. **Commit per item.** One coherent commit for each icon or illustration, so a bad one
   can be reverted alone.

### Practical notes

- Do not stop a dev or production server you did not start. Use a spare port for your own
  checks (for example `PLAYWRIGHT_PORT=3112`) and stop it by process id; a `pkill -f` with
  the port in the command line can kill your own shell.
- Rebuilding while a user's server runs on the same `.next` folder breaks its styles.
  Tell the user to restart theirs.
- The WebKit e2e project is opt-in (`PLAYWRIGHT_WEBKIT=1`) and is emulation, not a real
  Safari check. Report it as such.
