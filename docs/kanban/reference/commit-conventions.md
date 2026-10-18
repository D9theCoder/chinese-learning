# Commit-message convention

This is the repository's reference for people and AI agents drafting commit
messages. Apply it to new commits; existing history contains mixed styles.

## Subject

Use this format:

```text
<type>(<scope>): <imperative summary>
```

The scope is optional. Keep the complete subject within 72 characters, use a
lowercase type and scope, start the summary with an imperative verb, and omit a
final period. Use sentence case for the summary, as in `Add`, `Preserve`, or
`Group`. Name the affected behavior clearly enough to understand it in a log
without opening the diff. Prefer a shorter subject when it stays precise.

| Type | Use for |
| --- | --- |
| `feat` | A new user-facing capability |
| `fix` | Correcting existing behavior |
| `perf` | A performance improvement supported by evidence |
| `refactor` | Internal restructuring that preserves behavior |
| `docs` | Documentation changes |
| `test` | Tests or test infrastructure without application behavior changes |
| `build` | Build tooling, packaging, or dependency changes |
| `ci` | Continuous integration configuration |
| `chore` | Maintenance that does not fit a more specific type |
| `revert` | Reversing an earlier commit |

Choose the type from the main change. A bug fix that includes a regression test
is still `fix`; a feature that adds its required migration is still `feat`.
Avoid `chore` as a catch-all for features, fixes, or refactoring.

Use a scope when it locates the change: `search`, `vocabulary`, `lessons`,
`express`, `writing`, `progress`, `storage`, `review`, `ui`, `corpus`, or `pwa`.
This list is a starting point, not a fixed registry. Prefer the product area or
shared subsystem to a filename. Omit the scope for a genuinely cross-cutting
change instead of combining unrelated scopes.

## Body

A clear subject can stand alone for a small change. Add a body when a reviewer
needs the reason, a less obvious behavior change, a compatibility constraint,
or migration instructions. Separate it from the subject with a blank line.

Lead with the concrete problem and resulting behavior. Use one or two short
paragraphs for ordinary changes. Wrap prose at 72 characters; keep paths, URLs,
canonical IDs, and commands intact. Use bullets only for genuinely distinct
details. Explain implementation details only when they clarify a tradeoff or
something a reviewer must check.

Validation is optional in a commit body. If included, name only checks actually
performed against the change and report their actual outcomes. Keep long check
logs and audit findings in the PR or a linked report. A passing typecheck is not
browser validation; Chromium emulation is not physical-device acceptance.

Use `!` immediately before the colon only for an incompatible public or
persistent-data contract change. Add a `BREAKING CHANGE:` footer explaining what
breaks and how to migrate. An additive migration that preserves existing learner
records does not automatically make a commit breaking. Reference real issue
numbers or reports only when they are relevant; never invent them.

## Commit boundaries and authorization

- Drafting messages does not authorize staging, committing, or pushing. Follow
  the user's current instructions and any authorization already given in the
  conversation. A request to commit locally does not imply a push.
- Draft from the actual worktree diff. Before an authorized commit, inspect
  `git diff --cached` and write the final message from that staged content.
- Keep each commit coherent and usable. Include the tests that establish its
  behavior and migrations or shared components its code needs. Split independent
  changes; keep tightly coupled work together even when it spans several files.
- If one file mixes independent changes, split its hunks deliberately or keep
  the dependent changes together. A list of draft messages does not establish
  that whole-file staging will produce valid intermediate commits.
- Preserve unrelated work. Stage intended paths or hunks instead of staging the
  entire worktree without review.
- Describe what the commit delivers. Do not claim work that exists only in an
  earlier/later commit, an untracked file left out of staging, or a future plan.

## Examples

These are message-writing examples. Include each statement only when it is
supported by the corresponding commit.

```text
fix(search): Group equivalent vocabulary occurrences

Repeated source occurrences produce identical search rows. Group entries
with matching Hanzi, printed pinyin, and meaning while retaining links
to every original occurrence. Preserve distinct senses and source IDs.
```

```text
feat(progress): Share handwriting status across study views

Derive each character's status from its latest completed stroke attempt.
Show the same result in Lessons, Express Learn, and Writing, and retain
that result when a later attempt is interrupted.
```

```text
feat(storage): Preserve study marks in learner backups

Add local study marks without replacing existing learner records.
Include the marks in exports and accept older backups without them.
```

```text
docs: Define commit-message conventions for contributors
```

| Avoid | Prefer |
| --- | --- |
| `Update files` | `docs: Explain learner backup compatibility` |
| `fix: Fix bugs` | `fix(writing): Retain completion after interrupted practice` |
| `feat: Improve the user experience` | `feat(lessons): Add flagged section navigation` |
| `refactor: Add bookmarks` | `feat(progress): Add source-entry bookmarks` |
| `perf: Make everything faster` | Name the measured bottleneck and bound the claim to its evidence |
| `feat: Finish all requested changes` | Describe the behavior that this commit actually adds |

Avoid filler such as "various improvements," "comprehensive enhancement," or
"production-ready." Do not include chat transcripts, abandoned plans, agent
names, unsupported completion claims, or a claim that every check passed when
some checks were skipped or failed. Add authorship or attribution trailers only
when requested or established by repository policy.

## Optional editor template

The tracked [.gitmessage](../../../.gitmessage) contains commented writing prompts.
To enable it for this checkout, run:

```bash
git config --local commit.template .gitmessage
```

This is optional local configuration. The template is not installed
automatically, does not validate messages, and is not applied to messages
supplied through `git commit -m` or `--file`. Agents must still read this guide.

Before submitting a message, check that the subject names a concrete change,
the type matches its purpose, the body adds useful context, and every claim
matches the diff and available evidence.
