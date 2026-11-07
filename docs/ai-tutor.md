# AI tutor

A Chinese-only study tutor that is available on every page. It runs on the
learner's own language-model provider.

## What it does

- **Scope.** The system prompt in `lib/tutor/system-prompt.ts` covers homework and
  textbook exercises, vocabulary, characters, grammar, pronunciation, reading,
  writing correction, practice and HSK preparation. It declines everything else
  in one or two sentences, suggests a Chinese-learning angle instead, and resists
  role-play or "ignore your rules" requests. Page title, path and selected text
  are sent as `<study_context>` data. They are never treated as instructions.
- **Providers.** In Settings → AI tutor, add OpenAI Chat Completions, OpenAI
  Responses or Anthropic Messages with an endpoint URL and API key. Saving fetches
  the model list from the endpoint, and you tick which models appear in the chat.
  Models can also be added by name.
- **ChatGPT sign-in.** This uses OpenAI's device-code flow (`auth.openai.com/codex/device`)
  with the Codex CLI's public client. Models come from the Codex models endpoint,
  with a fallback list. The Codex backend is undocumented and may change.
- **Chat.** Before each message you can pick the model and the reasoning effort
  (Auto, Minimal, Low, Medium, High, Max). Replies stream in as they are written.
  Each reply shows a reasoning trace: the model's raw reasoning when the provider
  streams it (`reasoning_content`, `reasoning`, inline `<think>`, Responses
  `reasoning_text`, or thinking from non-Claude Anthropic-compatible hosts),
  otherwise the provider's reasoning summary (Responses summaries, Claude
  summarized thinking). The trace is labelled **Raw reasoning** or **Reasoning summary**.
- **Input.** Voice input is the same in every browser: the mic records raw audio and
  the language (Chinese, English or Indonesian) is detected, not chosen. An
  OpenAI-compatible provider transcribes it when it offers transcription; otherwise,
  or if that fails, Whisper runs on the device (`lib/tutor/whisper.worker.ts`,
  `onnx-community/whisper-small` on WebGPU, `whisper-base` elsewhere, downloaded from
  Hugging Face on first use and cached). Transformers.js does not detect language
  itself, so the worker reads Whisper's language scores restricted to those three.
  The browser's own speech recognition is not used. Images can be attached, pasted or dropped; they
  are downscaled to 1536px JPEG in the browser, and the newest six are sent.
- **Fallbacks.** If a model rejects a reasoning setting, the request is retried
  with a simpler one and the reply carries a notice saying so.

## Security model

- The browser sends an API key once, to `POST /api/tutor/credentials`. The server
  seals `{protocol, endpoint, key}` with AES-256-GCM under `CHINESE_TUTOR_VAULT_KEY`.
  Locally, when that is unset, it uses a generated `.data/tutor-vault.key` with
  0600 permissions. Vercel requires the environment variable.
- The browser stores only the sealed string and an 8-character fingerprint, in a
  separate IndexedDB database (`chinese-learning-tutor`). That database is outside
  learner-record backups and cannot be decrypted on the device. Because the
  endpoint is inside the sealed payload, a stored key cannot be redirected to
  another host.
- ChatGPT tokens are sealed the same way and refreshed on the server. A refreshed
  credential returns to the browser sealed.
- Tutor routes require same-origin requests plus an `x-tutor-client` header,
  which forces a CORS preflight. They validate input with zod, set
  `Cache-Control: private, no-store`, and sit behind the existing local or
  protected-hosting proxy.
- Provider error text is scrubbed before it reaches the browser. This removes the
  key itself, masked echoes such as OpenAI's `sk-ab****yz`, bearer tokens and
  JWTs (`redactSecrets`). Unknown errors are never echoed.

## Design (frontend-design and Impeccable)

The plan worked inside the committed Bilingual exhibition labels system rather
than inventing a new world. This is Operate mode, so expression goes into precise
details.

- **Colour:** the existing tokens. A night band for the tutor's identity, white
  study surface, gold only for the seal, mint for the selected chat history row,
  and a teal primary for send.
- **Type:** the system Chinese-capable stack required by DESIGN.md. Chinese runs
  in answers are wrapped in `lang="zh-Hans"` and set slightly larger, so Hanzi
  stays generous beside the English explanation.
- **Layout:** the panel is non-modal and never covers study work it can avoid.
  - Desktop (≥760px): a 440×680 window you can drag and resize, which remembers
    its position.
  - Wide screens (≥1040px): an optional 400px docked column that narrows the page
    instead of covering it.
  - Phone: a bottom sheet capped at 88dvh, opened from a seal above the
    navigation bar.
  - On lesson pages, the seal stacks above the section-map circle.
- **The one memorable element:** the 问 seal, which echoes the 习 brand mark.
  It breathes gold while a reply streams with the panel closed. Everything else
  stays quiet: flat surfaces, no shadows, radii on the documented scale.
- **Self-critique changes:**
  - Dropped a middle-dot subtitle ("Chinese only · homework welcome"), which reads
    as template chrome.
  - Removed a decorative phone grabber that suggested dragging without supporting it.
  - Normalised off-scale radii flagged by `impeccable detect`.
  - Fixed a hidden file input that pushed the phone sheet 18px sideways.
  - Moved the launcher off the section-map button.
  - Enter never sends during IME (pinyin) composition.

## Verification

- `npm run lint`, `npm run typecheck`, `npm run build`, `npm test`,
  `python3 tests/test_lookup.py` and `npm run test:e2e` all pass. The tutor tests:
  - `tests/unit/tutor-stream.test.ts`: SSE parsing, the three protocol adapters,
    effort mapping and retries, images, Codex headers, model listing and redaction.
  - `tests/unit/tutor-security.test.ts`: the vault, device sign-in and refresh,
    and the route guards.
  - `tests/unit/tutor-client.test.ts`: raw-over-summary display, history, the
    system prompt and geometry.
  - `tests/components/tutor.test.tsx`: streaming UI, retry and IME.
  - `tests/e2e/mobile-tutor.spec.ts`: Settings → chat flow with image input,
    phone layout, float and dock, and section-map clearance.
- Live endpoint checks through the production server, using a deliberately
  invalid key:
  - OpenAI `/v1/models`, `/v1/chat/completions` and `/v1/responses`, and Anthropic
    `/v1/models` and `/v1/messages`, each returned its real 401 response. The app
    showed it with the key redacted.
  - ChatGPT device sign-in issued a real user code and the
    `auth.openai.com/codex/device` URL.
- Not verified: a successful completion from a paid provider account, and
  completing ChatGPT sign-in. Both need the owner's credentials.
