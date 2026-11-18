# Repository Guidelines

This codebase is yours: what it's for and how it's built are your call, and you'll keep building on it.

## Project Structure & Module Organization

- `app/`: Next.js App Router pages, corpus API routes, and service worker.
- `components/`: feature-grouped React components; shared primitives in `components/ui/`.
- `lib/`: corpus retrieval, IndexedDB storage, review scheduling, and handwriting logic.
- `manifest.json`, `books/`, and `schemas/`: canonical textbook corpus and JSON schemas; `generated/` contains derived search indexes.
- `content/express/`: authored Express world content (region files and the cast), validated against `schemas/express-*.schema.json`; planet config and world logic live in `lib/express/world/`. Never edit `books/` for it.
- `config.yaml`: major product decisions (currently `express.version`: `world` or `legacy`), validated against `schemas/app-config.schema.json` by `npm run config:check` (part of `npm run build`) and read once at server start; restart (rebuild in production) after changing it.
- `scripts/`: corpus validation, retrieval, and asset generators. `public/` holds icons and licensed stroke geometry.
- `.agents/skills/scan-materials/`: project skill that guides an AI through reading a textbook PDF and transcribing it into the corpus JSON (Codex, Antigravity and OpenCode read it here; `.claude/skills/scan-materials` is a symlink for Claude Code). Use it when importing a new book; its `check_book.py` validates one book.
- `tests/`: unit, component, browser, and Python retrieval checks. `docs/` records implementation and acceptance evidence. Read `PRODUCT.md` and `DESIGN.md` before changing learning flows or visuals.

## Build, Test, and Development Commands

Requires Node.js 22.22.2+, Python 3, and Python `jsonschema`.

- `npm ci`: install pinned dependencies.
- `npm run dev`: serve development on `127.0.0.1:3000`.
- `npm run build && npm run start`: validate corpus, build with webpack, and serve production. The service worker is enabled in production only; development serves the app without it.
- `npm run lint` / `npm run typecheck`: run ESLint and strict TypeScript checks.
- `npm test`: run Vitest unit and component tests.
- `python3 tests/test_lookup.py`: run Python unittest retrieval checks.
- `npm run corpus:check`: validate source and reconcile indexes on a temporary copy, then validate the authored Express content (`npm run express:content` runs only that part).
- `npm run corpus:types` / `npm run hanzi:prepare`: regenerate application types/validators and local stroke assets.
- `python3 scripts/prepare-hanzi-font.py` (needs Python `fonttools` and `brotli`): rebuild the Kai Hanzi font subset. Run it whenever corpus or interface Hanzi change, including authored study aids; characters outside the subset fall back to the system font.

## Coding Style & Naming Conventions

Match existing two-space indentation, double quotes, and semicolons in TypeScript; use four spaces in Python. Use PascalCase component filenames, camelCase functions, and `@/` imports. Keep server corpus access separate from browser storage. ESLint uses Next.js rules; no formatter is configured. Regenerate `*.generated.*` files through scripts.

## Testing Guidelines

Use `*.test.ts` under `tests/unit/`, `*.test.tsx` under `tests/components/` with React Testing Library, and `*.spec.ts` under `tests/e2e/`. No numeric coverage threshold is configured. Cover changed behavior, especially source fidelity, persistence, and learner-record migration. After building, run `npm run test:e2e`; install Playwright Chromium/WebKit and host libraries. Mobile emulation does not establish physical-device acceptance.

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
- Invoke Impeccable skills for broader design reviews, refinements, or when explicitly requested.
- Do not modify `DESIGN.md` unless the design system itself is intentionally changed through explicit user instructions or through Impeccable commands.
- Preserve existing responsive behavior and accessibility.
- Style feature code with Tailwind v4 utilities, following the "Tailwind v4 implementation rules" in `DESIGN.md` (token font sizes as `text-(length:--var)`, unlayered CSS beats utilities so overrides need `!` or an owned rule, constants or components instead of long class strings, classes on children instead of `[&_x]:`). Compare computed styles against the previous build before calling a conversion done.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
