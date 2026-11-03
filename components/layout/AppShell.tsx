"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { Separator } from "@/components/ui/separator";
import { SlidingGroup } from "@/components/ui/sliding-group";
import { desktopDestinations, mobileDestinations, matchesDestination, type Destination } from "@/lib/navigation/destinations";

const settings: Destination = {
  label: "Settings",
  href: "/settings",
  icon: "settings",
};
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const current = (item: Destination) =>
    matchesDestination(pathname, item) ? ("page" as const) : undefined;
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
        <div className="header-actions">
          <ThemeToggle />
          <Link
            href={settings.href}
            className="header-settings"
            aria-label="Settings"
            aria-current={current(settings)}
          >
            <Icon name={settings.icon} />
            <span>Settings</span>
          </Link>
        </div>
      </header>
      <div className="app-layout">
        <SlidingGroup as="nav" className="desktop-nav" aria-label="Main navigation">
          {desktopDestinations.map((item) => (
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
        </SlidingGroup>
        <main id="main" className="main-content">
          {children}
        </main>
      </div>
      <SlidingGroup as="nav" className="bottom-nav" aria-label="Mobile navigation">
        {mobileDestinations.map((item) => (
          <Link key={item.href} href={item.href} aria-current={current(item)}>
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </Link>
        ))}
      </SlidingGroup>
    </>
  );
}
