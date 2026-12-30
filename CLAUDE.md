# CLAUDE.md

All repository rules live in [AGENTS.md](AGENTS.md) and apply in full here: project
structure, build and test commands, coding style, commit and pull request rules,
source safeguards, and UI guidelines (read `DESIGN.md` and `PRODUCT.md` first).

@AGENTS.md

## Practical notes

- Do not stop a dev or production server you did not start. Use a spare port for your own
  checks (for example `PLAYWRIGHT_PORT=3112`) and stop it by process id; a `pkill -f` with
  the port in the command line can kill your own shell.
- Rebuilding while a user's server runs on the same `.next` folder breaks its styles.
  Tell the user to restart theirs.
- The WebKit e2e project is opt-in (`PLAYWRIGHT_WEBKIT=1`) and is emulation, not a real
  Safari check. Report it as such.
