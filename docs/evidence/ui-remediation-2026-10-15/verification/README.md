# Verification evidence — 2026-10-15

Source baseline: d1af97d plus the uncommitted remediation changes. Screenshots and
first-content.json were produced by tests/e2e/mobile-ui-remediation.spec.ts on a
production build served at 127.0.0.1:4123. Playwright 1.64.0, headless Chromium,
touch-emulated phone contexts, reduced motion, regular text, natural scroll 0,
Find and filter collapsed. Each filename identifies route family, viewport width
(height 844), and voice fixture. Available voice is a deterministic adapter,
not real Mandarin audio. There is no Safari or physical-device acceptance.

The parent directory contains earlier screenshots. Those are historical and
include the incomplete 320px first-content layout. Current first-content checks
measure the complete first word row and the actual first Chinese sentence text.
See ../../../ui-remediation-acceptance-2026-10-15.md for dispositions and limits.
