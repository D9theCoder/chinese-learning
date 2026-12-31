import { routes } from "@/lib/navigation/routes";

export type Destination = {
  label: string;
  href: string;
  also?: string[];
};
/** A main tab: its label, and the character that stands for it. */
export type MainDestination = Destination & { glyph: string };

/** The five tabs, the same on the phone bar and the desktop rail. */
export const mainDestinations: MainDestination[] = [
  { label: "Home", href: routes.home, glyph: "家" },
  { label: "Lessons", href: routes.lessons, glyph: "书", also: [routes.appendices] },
  { label: "World", href: routes.express, glyph: "世" },
  { label: "Practice", href: routes.practice, glyph: "写", also: [routes.writing, routes.quiz] },
  { label: "Review", href: routes.review, glyph: "习" },
];

/** The Learn hub page is no longer in the bottom bar, but its "recent" lookup
 * still reads the lessons and Express destinations as one group. */
export const learnHubDestination: Destination = {
  label: "Learn",
  href: routes.learn,
  also: [routes.lessons, routes.appendices, routes.express],
};

export const settingsDestination: Destination = { label: "Settings", href: routes.settings };

/** Desktop links below the separator. */
export const toolDestinations: Destination[] = [
  { label: "Vocabulary", href: routes.vocabulary },
  settingsDestination,
];

export function matchesDestination(pathname: string, item: Destination) {
  if (item.href === routes.home) return pathname === routes.home;
  return [item.href, ...(item.also ?? [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
