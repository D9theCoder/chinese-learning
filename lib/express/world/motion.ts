/**
 * Whether the learner allows motion: not reduced, and Celebrations on. Screens
 * that time an effect (the star chart's zoom, the boss reveal) use this to cut
 * straight to the resting result instead. False where there is no window.
 */
export function motionAllowed(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return !window.matchMedia("(prefers-reduced-motion: reduce)").matches && document.documentElement.dataset.celebrations !== "off";
}
