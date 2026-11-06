"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { Tutor } from "@/components/tutor/Tutor";
import { TutorProvider } from "@/components/tutor/TutorProvider";
import { useT } from "@/lib/i18n/LanguageProvider";
import { SlidingGroup } from "@/components/ui/sliding-group";
import {
  desktopDestinations,
  mobileDestinations,
  matchesDestination,
  type Destination,
} from "@/lib/navigation/destinations";

function HeaderSettingsLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn("header-settings flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-[8px] px-2.5 text-(length:--type-label) text-header-muted no-underline aria-[current]:bg-[rgb(255_255_255/0.12)] aria-[current]:text-on-night md:hidden", className)} {...props} />;
}

const headerBarClass =
  "brand flex min-h-11 min-w-0 items-center gap-3 font-[650] text-(length:--type-brand) no-underline [&>span:last-child]:min-w-0 [&>span:last-child]:[overflow-wrap:normal]";
const settings: Destination = {
  label: "Settings",
  href: "/settings",
  icon: "settings",
};
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const t = useT();
  const current = (item: Destination) => (matchesDestination(pathname, item) ? ("page" as const) : undefined);
  return (
    <TutorProvider>
      <a
        className="fixed top-2 left-3 z-[100] bg-surface p-3 -translate-y-[150%] focus:translate-y-0"
        href="#main"
      >
        {t("Skip to content")}
      </a>
      <header className="flex min-h-[76px] items-center justify-between gap-3 bg-night px-6 py-4 text-on-night md:px-[max(28px,calc((100vw_-_1280px)/2))]">
        <Link href="/" className={headerBarClass}>
          <span
            className="brand-mark grid size-[34px] flex-none place-items-center border border-brand-border text-(length:--type-title-compact) font-normal"
            lang="zh-Hans"
          >
            习
          </span>
          <span>{t("Chinese learning")}</span>
        </Link>
        <div className="flex flex-none items-center gap-1.5">
          <ThemeToggle />
          <HeaderSettingsLink
            href={settings.href}
            aria-label={t("Settings")}
            aria-current={current(settings)}
          >
            <Icon name={settings.icon} />
            <span className="max-xs:hidden">{t("Settings")}</span>
          </HeaderSettingsLink>
        </div>
      </header>
      <div className="app-layout m-auto flex max-w-[1320px]">
        <SlidingGroup as="nav" className="desktop-nav" aria-label={t("Main navigation")}>
          {desktopDestinations.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item)}>
              <Icon name={item.icon} />
              {t(item.label)}
            </Link>
          ))}
          <Separator className="my-3 md:mx-3.5 md:my-2.5 md:data-[orientation=horizontal]:w-auto" />
          <Link href="/vocabulary" aria-current={pathname === "/vocabulary" ? "page" : undefined}>
            <Icon name="search" />
            {t("Vocabulary")}
          </Link>
          <Link
            href="/quiz"
            aria-current={pathname === "/quiz" || pathname.startsWith("/quiz/") ? "page" : undefined}
          >
            <Icon name="quiz" />
            {t("Quiz")}
          </Link>
          <Link href={settings.href} aria-current={current(settings)}>
            <Icon name={settings.icon} />
            {t(settings.label)}
          </Link>
          <p>{t("Your learning records stay on this device.")}</p>
        </SlidingGroup>
        <main id="main" className="main-content w-full min-w-0 [overflow-wrap:anywhere]">
          {children}
        </main>
      </div>
      <SlidingGroup as="nav" className="bottom-nav" aria-label={t("Mobile navigation")}>
        {mobileDestinations.map((item) => (
          <Link key={item.href} href={item.href} aria-current={current(item)}>
            <Icon name={item.icon} />
            <span>{t(item.label)}</span>
          </Link>
        ))}
      </SlidingGroup>
      <Tutor />
    </TutorProvider>
  );
}
