# Repository Guidelines

This codebase is yours: what it's for and how it's built are your call, and you'll keep building on it.

## Order of authority

The owner's decisions win. A decision the owner makes in the current conversation, or records in an active handoff under `docs/kanban/active/`, outranks this file, `CLAUDE.md`, `DESIGN.md`, `PRODUCT.md`, and any skill (Impeccable included). When they conflict, follow the owner, say once which rule it breaks, and update the rule file to match in the same change. The active handoff for the Express world is [docs/kanban/active/express-living-worlds-26-11-2026/handoff-2026-11-26-living-worlds.md](docs/kanban/active/express-living-worlds-26-11-2026/handoff-2026-11-26-living-worlds.md): 2D layered anime-chibi puppets for Ge-chan (updated 2026-11-27; replacing 3D image-to-mesh for Ge-chan), detailed 3D planets, ground-level 3D planet environments, animated screen changes, and multiple-choice pinyin. Since 2026-11-29 the owner is also trying a painted 2.5D look for the region trails: [docs/kanban/active/express-painted-world-29-11-2026/handoff-2026-11-29-painted-world.md](docs/kanban/active/express-painted-world-29-11-2026/handoff-2026-11-29-painted-world.md) is the newer direction wherever the two differ. The study app outside the World follows the red-to-ink redesign (owner decision 2026-12-30): `DESIGN.md` is its guide, and older screenshots, critiques and archived handoffs do not limit it.

## Project Structure & Module Organization

- `app/`: Next.js App Router pages, corpus API routes, and service worker.
- `components/`: feature-grouped React components; shared primitives in `components/ui/`.
- `lib/`: corpus retrieval, IndexedDB storage, review scheduling, and handwriting logic.
- `manifest.json`, `books/`, and `schemas/`: canonical textbook corpus and JSON schemas; `generated/` contains derived search indexes. Books: `dc2-ec1` (HSK 1), `hsk2-course` and `hsk3-course`; `lib/corpus/library.ts` reads them together and `lessonBookIds` in `lib/corpus/ids.ts` lists the ones the reader accepts. Textbook recordings are private and Git-ignored in `assets/audio/<book-id>/`; `answer-key-ai-draft.json` in a book holds AI-suggested answers, never textbook keys.
- `content/express/`: authored Express world content (region files and the cast), validated against `schemas/express-*.schema.json`; planet config and world logic live in `lib/express/world/`. Never edit `books/` for it.
- Red to ink: `lib/review/ink.ts` alone decides how dark a word is, `lib/lessons/props.ts` gives every lesson its object and text papers (add an entry when a book is added), and `app/styles/base.css` holds the paper tokens while `app/styles/world-tokens.css` restores the World's.
- `scripts/`: corpus validation, retrieval, and asset generators (`scripts/art/` holds the Express art tools: `h3_colab/` the painted-art pipeline, `qwen_colab/` the Qwen-Image runner, and the cast packer). `public/` holds icons, licensed stroke geometry, and the Express world's shipped art (`public/world/`: textures and raster art, kept out of the service-worker precache).
- Express world art is painted raster, not hand-drawn SVG (owner decision 2026-11-29): every chapter of every world has its own backdrop, ground, landmark, props and boss in `public/world/painted/<planet>/<rNN>/`, with a shared set per world in `shared/`. PixiJS draws the trails and chapter maps, three.js the lesson backdrops and boss boards, all in the stage canvas (`components/express/world/stage/painted/`). PixiJS shares three.js's WebGL context, so every PixiJS call that touches the GPU (render, resize, unload, destroy) goes through `painted/pixi-host.ts` (`run`, `paint`, `draw`). Prompts, matting and packing live in `scripts/art/h3_colab/`. The star chart's planets stay 3D globes; Ge-chan is a 2D layered anime-chibi puppet (owner decision 2026-11-27) whose structure is written once in `lib/express/world/ge-chan-structure.ts` for both renderers. There is no 3D fallback (the earlier 3D Lantern Haven and `?art=3d` were removed on 2026-11-30): a screen that cannot be painted draws itself flat. Every shipped raster keeps its provenance (generation prompt or source) in a sidecar or the art log.
- The Express cast is anime cel art (owner decision 2026-11-30). `scripts/art/pack_cel_cast.py` packs it all: Ge-chan's puppet, face atlas and stills, and the A-zhu and Xiao Deng stills, recording each picture's prompt and real model.
- `.agents/skills/scan-materials/`: project skill that guides an AI through reading a textbook PDF and transcribing it into the corpus JSON (Codex, Antigravity and OpenCode read it here; `.claude/skills/scan-materials` is a symlink for Claude Code). Use it when importing a new book; its `check_book.py` validates one book.
- `tests/`: unit, component, property, browser, and Python retrieval checks. `docs/invariants.md` lists what must always hold and which test covers each past bug; the rest of `docs/` records implementation and acceptance evidence. Read `PRODUCT.md` and `DESIGN.md` before changing learning flows or visuals.

## Build, Test, and Development Commands

Requires Bun 1.4.4+, Python 3, and Python `jsonschema`. `bunfig.toml` makes every `bun run` command use Bun, including tools that ask for Node.js; use `bun run test`, not `bun test` (Bun's own runner).

- `bun ci`: install pinned dependencies.
- `bun run dev`: serve development on `127.0.0.1:3000`.
- `bun run build && bun run start`: validate corpus, build with webpack, and serve production. The service worker is enabled in production only; development serves the app without it.
- `bun run lint` / `bun run typecheck`: run ESLint and strict TypeScript checks.
- `bun run test`: run Vitest unit, component and property tests.
- `bun run prove`: prove arithmetic and routing invariants with Z3 (install instructions in `scripts/prove-invariants.py`). It stops when the source it models changes: check the model, then update the quoted code.
- `python3 tests/test_lookup.py`: run Python unittest retrieval checks.
- `bun run corpus:check`: validate source and reconcile indexes on a temporary copy, then validate the authored Express content (`bun run express:content` runs only that part).
- `bun run corpus:types` / `bun run hanzi:prepare`: regenerate application types/validators and local stroke assets.
- `python3 scripts/prepare-hanzi-font.py` (needs Python `fonttools` and `brotli`): rebuild the Kai Hanzi font subset. Run it whenever corpus or interface Hanzi change, including authored study aids; characters outside the subset fall back to the system font.

## Coding Style & Naming Conventions

Match existing two-space indentation, double quotes, and semicolons in TypeScript; use four spaces in Python. Use PascalCase component filenames, camelCase functions, and `@/` imports. Keep server corpus access separate from browser storage. ESLint uses Next.js rules; no formatter is configured. Regenerate `*.generated.*` files through scripts.

## Testing Guidelines

Use `*.test.ts` under `tests/unit/`, `fast-check` properties under `tests/properties/`, `*.test.tsx` under `tests/components/` with React Testing Library, and `*.spec.ts` under `tests/e2e/`. No numeric coverage threshold is configured. Cover changed behavior, especially source fidelity, persistence, and learner-record migration. For every bug fix, add a property that states what the bug broke, see it fail first, and add a line to the ledger in `docs/invariants.md`; `await` every `fc.assert`. Unit files share workers unless they call `vi.mock` (see `vitest.config.ts`), so restore any global a unit test changes. After building, run `bun run test:e2e`; install Playwright Chromium/WebKit and host libraries. Mobile emulation does not establish physical-device acceptance.

## Commit & Pull Request Guidelines

Read [docs/kanban/reference/commit-conventions.md](docs/kanban/reference/commit-conventions.md) before drafting messages or creating commits. Use `<type>(<scope>): <imperative summary>` (scope optional), keep subjects within 72 characters, and describe the concrete behavior in the actual diff. Include a short body only when it explains why, a meaningful constraint, or a migration. Report validation accurately; avoid vague summaries, unsupported claims, and conversational history. `.gitmessage` provides an optional local editor template.

Drafting messages does not authorize staging or committing. Commit only when authorized in the current conversation, and stage only intended files. Keep each commit coherent and usable; include its relevant tests. PRs should describe behavior, scope, validation results, and limitations; link relevant issues and include screenshots for UI changes.

The default branch is `master` and is protected. Create commits on a separate branch, push that branch to `origin`, and merge through a GitHub pull request after the required checks pass. Do not commit directly on `master`, push directly to it, or merge feature branches into it locally. A request to merge into main means merging the pull request into the repository's actual default branch. Always squash-merge pull requests (`gh pr merge --squash`); do not use merge commits or rebase merges. Write the squash commit subject and body to follow the commit conventions above. Never bypass branch protection, force-push the default branch, or use an administrator override. After the remote merge, update local `master` with a fast-forward pull.

## Source & Configuration Safeguards

Preserve canonical IDs, section order, printed pinyin, nulls, and partial coverage. Handle transcription corrections separately; never invent missing content. Keep corpus files outside `public/` and learner records in IndexedDB. Configure private mounts through `.env.local` using `.env.example`. Public hosting requires publishing-rights confirmation and access control.

## UI Design Guidelines

- Read `DESIGN.md` before making UI changes.
- Follow the established design tokens, typography, spacing, colors, and component patterns.
- For minor UI adjustments, modify the relevant components directly.
- Invoke Impeccable skills for broader design reviews, refinements, or when explicitly requested. When the owner has already pinned a direction, skip Impeccable's question rounds and concept rolls and record the owner's words as the direction instead.
- Update `DESIGN.md` whenever the owner changes the design system (see Order of authority); otherwise change it only through explicit user instructions or Impeccable commands.
- Preserve existing responsive behavior and accessibility.
- Style feature code with Tailwind v4 utilities, following the "Tailwind v4 implementation rules" in `DESIGN.md` (token font sizes as `text-(length:--var)`, unlayered CSS beats utilities so overrides need `!` or an owned rule, constants or components instead of long class strings, classes on children instead of `[&_x]:`). Compare computed styles against the previous build before calling a conversion done.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
