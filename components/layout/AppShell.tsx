"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { Separator } from "@/components/ui/separator";

type Destination = {
  label: string;
  href: string;
  icon: IconName;
  mobileLabel?: string;
  /** Extra path prefixes that belong to this destination. */
  also?: string[];
};
const destinations: Destination[] = [
  { label: "Home", href: "/", icon: "home" },
  {
    label: "Lessons",
    mobileLabel: "Read",
    href: "/lessons",
    icon: "book",
    also: ["/appendices"],
  },
  { label: "Express Learn", mobileLabel: "Express", href: "/express", icon: "express" },
  { label: "Writing", mobileLabel: "Write", href: "/writing", icon: "pen" },
  { label: "Review", href: "/review", icon: "review" },
];
const settings: Destination = {
  label: "Settings",
  href: "/settings",
  icon: "settings",
};
function matches(pathname: string, item: Destination) {
  if (item.href === "/") return pathname === "/";
  return [item.href, ...(item.also ?? [])].some(
    (base) => pathname === base || pathname.startsWith(`${base}/`),
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const current = (item: Destination) =>
    matches(pathname, item) ? ("page" as const) : undefined;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="app-header">
        <Link href="/" className="brand">
          <span className="brand-mark" lang="zh-Hans">
            习
          </span>
          <span>Chinese learning</span>
        </Link>
        <Link
          href={settings.href}
          className="header-settings"
          aria-label="Settings"
          aria-current={current(settings)}
        >
          <Icon name={settings.icon} />
          <span>Settings</span>
        </Link>
      </header>
      <div className="app-layout">
        <nav className="desktop-nav" aria-label="Main navigation">
          {destinations.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item)}>
              <Icon name={item.icon} />
              {item.label}
            </Link>
          ))}
          <Separator className="separator" />
          <Link href="/vocabulary" aria-current={pathname === "/vocabulary" ? "page" : undefined}>
            <Icon name="search" />Vocabulary
          </Link>
          <Link href="/quiz" aria-current={pathname === "/quiz" || pathname.startsWith("/quiz/") ? "page" : undefined}>
            <Icon name="quiz" />Quiz
          </Link>
          <Link href={settings.href} aria-current={current(settings)}>
            <Icon name={settings.icon} />
            {settings.label}
          </Link>
          <p>Your learning records stay on this device.</p>
        </nav>
        <main id="main" className="main-content">
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {destinations.map((item) => (
          <Link key={item.href} href={item.href} aria-current={current(item)}>
            <Icon name={item.icon} />
            <span>{item.mobileLabel ?? item.label}</span>
          </Link>
        ))}
      </nav>
    </>
  );
}
