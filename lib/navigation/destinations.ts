import { routes } from "@/lib/navigation/routes";
import type { IconName } from "@/lib/ui/icon-name";

export type Destination = {
  label: string;
  href: string;
  icon: IconName;
  also?: string[];
};

export const mobileDestinations: Destination[] = [
  { label: "Home", href: routes.home, icon: "home" },
  { label: "Lessons", href: routes.lessons, icon: "book", also: [routes.appendices] },
  { label: "Express", href: routes.express, icon: "express" },
  { label: "Practice", href: routes.practice, icon: "pen", also: [routes.writing, routes.quiz] },
  { label: "Review", href: routes.review, icon: "review" },
];

/** The Learn hub page is no longer in the bottom bar, but its "recent" lookup
 * still reads the lessons and Express destinations as one group. */
export const learnHubDestination: Destination = {
  label: "Learn",
  href: routes.learn,
  icon: "book",
  also: [routes.lessons, routes.appendices, routes.express],
};

// Desktop keeps its original destinations, labels, and order.
export const desktopDestinations: Destination[] = [
  { label: "Home", href: routes.home, icon: "home" },
  { label: "Lessons", href: routes.lessons, icon: "book", also: [routes.appendices] },
  { label: "Express Learn", href: routes.express, icon: "express" },
  { label: "Writing", href: routes.writing, icon: "pen" },
  { label: "Review", href: routes.review, icon: "review" },
];

export const settingsDestination: Destination = { label: "Settings", href: routes.settings, icon: "settings" };

/** Desktop links below the separator. */
export const desktopToolDestinations: Destination[] = [
  { label: "Vocabulary", href: routes.vocabulary, icon: "search" },
  { label: "Quiz", href: routes.quiz, icon: "quiz" },
  settingsDestination,
];

export function matchesDestination(pathname: string, item: Destination) {
  if (item.href === routes.home) return pathname === routes.home;
  return [item.href, ...(item.also ?? [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
