import type { IconName } from "@/components/layout/Icon";

export type Destination = {
  label: string;
  href: string;
  icon: IconName;
  also?: string[];
};

export const mobileDestinations: Destination[] = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Learn", href: "/learn", icon: "book", also: ["/lessons", "/appendices", "/express"] },
  { label: "Practice", href: "/practice", icon: "pen", also: ["/writing", "/quiz"] },
  { label: "Review", href: "/review", icon: "review" },
  { label: "Search", href: "/vocabulary", icon: "search" },
];

// Desktop keeps its original destinations, labels, and order.
export const desktopDestinations: Destination[] = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Lessons", href: "/lessons", icon: "book", also: ["/appendices"] },
  { label: "Express Learn", href: "/express", icon: "express" },
  { label: "Writing", href: "/writing", icon: "pen" },
  { label: "Review", href: "/review", icon: "review" },
];

export function matchesDestination(pathname: string, item: Destination) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
