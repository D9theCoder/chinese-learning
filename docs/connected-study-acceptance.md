# Connected study acceptance

Date: 2026-10-17. Branch: `feat/connected-study-workflow`. This covers all six
requests in the owner-supplied task, plus the subsequent Practice toolbar
alignment report. See [implementation contract](connected-study-plan.md).

## Requirement evidence

| Requirement | Implementation | Verification |
| --- | --- | --- |
| Resume across the app, retaining textbook continuation | Shared destination store/hook, Home continuation, reader/material/writing/review integration | Browser: Express practice resumes through Home; Express reading position and selected writing character restore. Existing optional/reference lesson resume regression passes. |
| Optional small Express practice sessions | Size selector, canonical references/revisions, explicit reveal and self-rating, saved progress, completion and repeat-again actions | Component: reload preserves reveal/ratings, changed source retains the prior session. Browser: eight-entry session finishes, one again entry can repeat, five-entry size works, no automatic enrollment or study completion. |
| Review management and bounded sessions | Search/type/status browser, pause/resume, confirmed removal, atomic undo, persisted session snapshot | Unit: stale writes/undo rejected and transaction failures roll back. Browser: manage/filter/pause/resume/remove/undo work, ten of twelve cards stop at the session boundary and reload preserves position. |
| Separate writing recall | Source-word meaning and original whole-word pinyin; hidden character/outline; explicit reveal; existing Guided mode | Unit: missing, mismatched and leaking cues rejected. Browser: hidden text and disabled reveal aids until requested, explicit reveal exposes ratings, Guided remains available. Existing real-stroke/touch tests pass. |
| One complete flag library | Home/Express entry points, private all-ID resolution, five content groups, unavailable references and explicit unflagging | Unit: late-book IDs and all groups resolve without collection paging. Browser: all groups and an unavailable item render; removing one flag persists without changing lesson/review progress. |
| Useful export status and reminders | Device-only last-export timestamp/dismissal, changed-record count, Settings status and Home reminder | Unit: count/threshold/dismissal/export baseline and exclusion of device metadata from backups. Browser: weekly dismissal survives reload; a download request updates the displayed date and resets the count. |
| Reported toolbar misalignment | Preserve shared button slot through Popover composition; center on the summary row | Browser: 320/390/1440px, collapsed/expanded tools; controls remain at least 44px tall and centers differ by less than 1px. |
| Existing records remain usable | Additive IndexedDB v5; optional new backup stores/metadata | Unit: v4 migration preserves marks, older backups accepted, new state round-trips, unsafe restore destinations rejected before writes. Existing backup preview/atomic restore tests pass. |

## Executed checks

- `npm run build`: passed, including corpus reconciliation and build TypeScript.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm test`: 200 tests passed in 30 files.
- `python3 tests/test_lookup.py`: six tests passed.
- `PLAYWRIGHT_PORT=3100 npm run test:e2e`: 42 tests passed, including eight new
  connected-study cases and all existing API/Chromium regressions.
- Impeccable component detector: empty findings array; edit hooks reported no
  deterministic issues in the changed UI.
- Desktop 1440×1000 and phone 390×844: seven representative states each, no
  horizontal document overflow and no uncaught page errors. Final images were
  captured with normal service-worker registration and settled content.

An initial browser regression exposed expanded practice setup pushing the first
material below phone navigation. The compact setup popover preserves the previous
first-material placement; all eight existing 320/390px speech-fixture checks now
pass. The owner's toolbar screenshot exposed the Popover trigger replacing the
shared button slot and falling back to 36px sizing. Restoring the slot fixes both
sizing and alignment. Final recorded center differences are 0px at 390/1440px
and 0.39px at 320px.

`docs/evidence/connected-study/` retains representative screenshots, the complete
14-state visual metric report, toolbar metrics, and first-material measurements.
Additional local captures are under `.impeccable/review/connected-study/`.
Historical test-generated evidence files were restored after the suite; new
evidence is recorded separately.

## Existing limitations and checks

`npm run ui:registry:check` reports a pre-existing hash mismatch for
`components/ui/sheet.tsx`. Its HEAD hash is
`d998a8ec27bee6473a644501289d0e019a05e6c1799da796e65ccb468d6396b9` while the
recorded installation hash is
`ea473d38a26a9b0b879e5a13139899ad45e9782e896b3fa205c7763a6c506876`.
Both the component and receipt are unchanged by this feature branch.

The pre-existing DESIGN.md/sidecar freshness warning is recorded without
repairing unrelated design-system metadata. No tokens or shared primitives were
changed. The current textbook corpus is unchanged.

The sandbox prevents Next.js's TypeScript worker from spawning (`EPERM`, exposed
as empty `--showConfig` output). Production builds and local browser checks used
the permitted execution path; standalone lint and TypeScript checks also passed.

Browser evidence is Chromium and emulation, including the repository's touch and
200% reflow regressions. It does not establish physical-device, Safari/WebKit,
installed-PWA, or real Mandarin-voice acceptance. Core reading/practice continues
to require its private online source. Export initiation is not proof that a file
was retained. Existing application versions cannot read the new fields/stores in
new exports, though this version accepts older backups.

## Independent design review

The final independent Impeccable reviewer returned **ship**, with no material
fixes remaining after the Practice toolbar correction. The review covered the
desktop/mobile default surfaces, all 14 feature-state screenshots, and the
320/390/1440px toolbar captures, alongside source inspection of persistence and
the six requirements. The reviewer did not run browser automation or tests;
the executed checks above belong to the implementation verification.

- **Persistence:** saved destinations, explicit practice/review sessions,
  paused schedules, retained flags, and device-local export status keep their
  distinct meanings. Source references and revision checks support resuming
  without silently substituting new material.
- **Fidelity:** the extensions retain original Chinese, printed whole-word
  pinyin, canonical references, visible unavailable states, and separate learner
  actions. Recall ratings, handwriting results, flags, lesson completion, and
  review enrollment remain independent. Export wording describes a download
  request rather than a retained backup file.
- **Ceiling:** approval applies to the mounted six-feature scope and the
  toolbar report, within the browser/device limits above. Future imports may
  require collection-practice pagination review; current chapters, topics, and
  grammar categories remain below the 50-entry collection page size.
- **Material fixes:** none remain in the final review. The shared button slot
  and summary-row alignment are restored; the saved toolbar measurements show
  44px-or-taller controls and center differences below 1px at all three widths.
- **Keep:** generous Chinese with adjacent pinyin, the teal/mint palette, flat
  white surfaces, shared shadcn controls, Lucide icons, and the five-destination
  navigation. These features extend the existing Operate-mode application.

The separate documentation verification checked `PRODUCT.md`, `DESIGN.md`, the
implementation contract, the current stylesheet diff, Home/Express composition,
and representative practice, review-management, recall, flags, and export-status
components. It also inspected the retained desktop Home, phone practice, and
phone toolbar images, plus the visual, toolbar, and first-material metric files.
The component imports and added layout rules consume the incumbent system;
no new palette, type ramp, token scale, shared primitive, or visual world is
introduced. `DESIGN.md` and `.impeccable/design.json` were preserved, with no
documentation-only normalization of the existing system.

This documentation pass did not launch a browser or rerun checks. The existing
sheet installation-hash mismatch and design-sidecar freshness warning remain
recorded above; neither is canonized as a design rule or repaired by this work.
