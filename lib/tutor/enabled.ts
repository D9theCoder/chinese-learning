/** The AI tutor is off unless the build opts in. Disabled by the owner on
 * 2026-11-15: the launcher, its Settings section and every /api/tutor route
 * are unavailable, while saved conversations and providers stay on the device.
 * Set NEXT_PUBLIC_TUTOR_ENABLED=true at build time to restore it. */
export const tutorEnabled = process.env.NEXT_PUBLIC_TUTOR_ENABLED === "true";
