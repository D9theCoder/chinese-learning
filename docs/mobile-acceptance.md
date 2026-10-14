# Mobile acceptance

Automated evidence was collected on 2026-10-14 using production Next.js and
Playwright Chromium with a Pixel 7 viewport. These are browser-emulated results,
separate from physical phone and installed PWA acceptance.

## Automated browser evidence

| Scenario | Chromium emulation |
| --- | --- |
| Source-ordered lesson and readable Chinese/pinyin | Passed, with screenshots |
| Vocabulary sheet focus return | Passed |
| Ungraded response and explicit recognition review persistence | Passed |
| Touch quiz and recorded writing attempt | Passed via CDP touch paths |
| Character change and unsupported geometry state | Passed |
| Drawing restricted to canvas | CSS touch-action assertions passed; real scrolling unrun |
| Explicit lesson and geometry download | Passed |
| Cold offline page and reload into saved lesson | Passed with network emulation |
| Offline writing and progress across reload | Passed |
| Export and confirmed restore | Passed |
| Revised source replacement and failed geometry retry | Unit tests passed |
| Worker cache excludes private APIs and bulk geometry | Passed |
| Worker update across deployed versions | Not run |

WebKit could not launch because required host libraries are missing. The iPhone
project remains configured; it has not passed on this host.

## Physical device release checklist

Record device, OS, browser version, and results before claiming mobile release acceptance.

| Scenario | Android Chrome | iOS Safari | Installed Android | Installed iOS |
| --- | --- | --- | --- | --- |
| Online first load and readable Chinese/pinyin | Not run | Not run | Not run | Not run |
| Complete source-ordered lesson and partial appendix | Not run | Not run | Not run | Not run |
| Vocabulary sheet keyboard/focus handling | Not run | Not run | Not run | Not run |
| Single-character touchscreen quiz and persisted attempt | Not run | Not run | Not run | Not run |
| Rapid switching without stale events | Not run | Not run | Not run | Not run |
| Page scrolling outside writing canvas | Not run | Not run | Not run | Not run |
| Installability and launch icon | Not run | Not run | Not run | Not run |
| Explicit lesson and geometry download | Not run | Not run | Not run | Not run |
| Airplane-mode cold restart | Not run | Not run | Not run | Not run |
| Offline animation/quiz and retained progress | Not run | Not run | Not run | Not run |
| Reconnect, revised source prompt, and app update | Not run | Not run | Not run | Not run |
| Export/restore after storage eviction | Not run | Not run | Not run | Not run |

The worker is enabled in production and disabled in development. Storage can be
evicted; downloaded content alone is not a backup of learning records.
