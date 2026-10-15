"use client";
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
        <a href="/" className="brand">
          <span className="brand-mark" lang="zh-Hans">
            习
          </span>
          <span>Chinese learning</span>
        </a>
        <a
          href={settings.href}
          className="header-settings"
          aria-label="Settings"
          aria-current={current(settings)}
        >
          <Icon name={settings.icon} />
          <span>Settings</span>
        </a>
      </header>
      <div className="app-layout">
        <nav className="desktop-nav" aria-label="Main navigation">
          {destinations.map((item) => (
            <a key={item.href} href={item.href} aria-current={current(item)}>
              <Icon name={item.icon} />
              {item.label}
            </a>
          ))}
          <Separator className="separator" />
          <a href="/vocabulary" aria-current={pathname === "/vocabulary" ? "page" : undefined}>
            <Icon name="search" />Vocabulary
          </a>
          <a href={settings.href} aria-current={current(settings)}>
            <Icon name={settings.icon} />
            {settings.label}
          </a>
          <p>Your learning records stay on this device.</p>
        </nav>
        <main id="main" className="main-content">
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {destinations.map((item) => (
          <a key={item.href} href={item.href} aria-current={current(item)} aria-label={item.label}>
            <Icon name={item.icon} />
            <span>{item.mobileLabel ?? item.label}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
