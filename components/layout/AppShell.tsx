"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

const destinations: { label: string; href: string; icon: IconName }[] = [
  { label: "Home", href: "/", icon: "home" },
  { label: "Lessons", href: "/lessons", icon: "book" },
  { label: "Writing", href: "/writing", icon: "pen" },
  { label: "Review", href: "/review", icon: "review" },
  { label: "Downloads", href: "/downloads", icon: "download" },
];
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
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
        <a href="/settings" className="header-settings" aria-label="Settings">
          <Icon name="settings" />
          <span>Settings</span>
        </a>
      </header>
      <div className="app-layout">
        <nav className="desktop-nav" aria-label="Main navigation">
          {destinations.map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={
                pathname === item.href ||
                (item.href === "/lessons" &&
                  (pathname.startsWith("/lessons/") || pathname === "/study"))
                  ? "page"
                  : undefined
              }
            >
              <Icon name={item.icon} />
              {item.label}
            </a>
          ))}
          <a href="/vocabulary">
            <Icon name="search" />
            Vocabulary
          </a>
          <a href="/settings">
            <Icon name="settings" />
            Settings
          </a>
          <p>Your learning records stay on this device.</p>
        </nav>
        <main id="main" className="main-content">
          {children}
        </main>
      </div>
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {destinations.map((item) => (
          <a
            key={item.href}
            href={item.href}
            aria-current={
              pathname === item.href ||
              (item.href === "/lessons" &&
                (pathname.startsWith("/lessons/") || pathname === "/study"))
                ? "page"
                : undefined
            }
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
