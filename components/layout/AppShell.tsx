"use client";
import Link from "next/link";
import { BrandMark, BrandWordmark, brandName } from "@/components/brand/BrandMark";
import { HeaderSearch, TodayStrip } from "@/components/layout/StudyBar";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useInsertionEffect, useRef, type ComponentProps, type ReactNode, type RefObject } from "react";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";
import { PreferenceAttributes } from "./PreferenceAttributes";
import { Separator } from "@/components/ui/separator";
import { cn } from "cn";
import { Tutor } from "@/components/tutor/Tutor";
import { TutorProvider } from "@/components/tutor/TutorProvider";
import { tutorEnabled } from "@/lib/tutor/enabled";
import { useT } from "@/lib/i18n/LanguageProvider";
import { isWorldScreenPath } from "@/lib/express/routes";
import { SlidingGroup } from "@/components/ui/sliding-group";
import {
  desktopDestinations,
  desktopToolDestinations,
  mobileDestinations,
  settingsDestination,
  matchesDestination,
  type Destination,
} from "@/lib/navigation/destinations";

function HeaderSettingsLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link data-icon-host="" className={cn("header-settings flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-(--radius-control) px-2.5 text-(length:--type-label) text-header-muted no-underline aria-[current]:bg-[rgb(255_255_255/0.12)] aria-[current]:text-on-night", className)} {...props} />;
}

const headerBarClass =
  "brand flex min-h-[44px] min-w-0 items-center gap-[12px] font-[650] text-(length:--type-brand) no-underline";
/** Publishes the header and bottom-nav heights as --chrome-top and --chrome-nav,
 * so full-height views (the quiz stage, the docked tutor) line up with them at any text size. */
function useChromeSize(header: RefObject<HTMLElement | null>, nav: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    const measure = () => {
      root.style.setProperty("--chrome-top", `${header.current?.offsetHeight ?? 0}px`);
      root.style.setProperty("--chrome-nav", `${nav.current?.offsetHeight ?? 0}px`);
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    for (const node of [header.current, nav.current]) if (node) observer?.observe(node);
    return () => observer?.disconnect();
  }, [header, nav]);
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // World screens show only the main navigation (world-chrome.css restyles it);
  // the header and the tutor are not rendered at all.
  const worldScreen = isWorldScreenPath(pathname);
  // World styles key off <html data-world>. A root `:has()` would restyle the whole page on every
  // DOM change. Set in the insertion phase, so no layout effect measures the other chrome.
  useInsertionEffect(() => {
    document.documentElement.toggleAttribute("data-world", worldScreen);
  }, [worldScreen]);
  const t = useT();
  const header = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  useChromeSize(header, nav);
  const current = (item: Destination) => (matchesDestination(pathname, item) ? ("page" as const) : undefined);
  return (
    <>
      <a
        className="fixed top-2 left-3 z-[100] bg-surface p-3 -translate-y-[150%] focus:translate-y-0"
        href="#main"
      >
        {t("Skip to content")}
      </a>
      {worldScreen ? null : <header ref={header} className="flex min-h-[76px] items-center justify-between gap-[12px] bg-night px-[24px] py-[16px] text-on-night md:min-h-[64px] md:gap-[20px] md:py-[12px] md:px-[max(28px,calc((100vw_-_1280px)/2))]">
        <Link href="/" className={headerBarClass} aria-label={t("{name}, home", { name: brandName })}>
          <BrandMark size={36} ground="night" />
          <BrandWordmark ground="night" />
        </Link>
        <div className="study-bar">
          <Suspense fallback={<div className="study-bar-search" />}>
            <HeaderSearch />
          </Suspense>
          <TodayStrip />
        </div>
        <div className="flex flex-none items-center gap-1.5">
          <HeaderSettingsLink href="/vocabulary" aria-label={t("Search")} aria-current={pathname === "/vocabulary" ? "page" : undefined} className="header-search-link" data-icon-host="">
            <Icon name="search" />
          </HeaderSettingsLink>
          <ThemeToggle />
          <HeaderSettingsLink
            href={settingsDestination.href}
            aria-label={t("Settings")}
            aria-current={current(settingsDestination)}
          >
            <Icon name={settingsDestination.icon} />
            <span className="max-xs:hidden md:sr-only">{t("Settings")}</span>
          </HeaderSettingsLink>
        </div>
      </header>}
      <div className="app-layout m-auto flex max-w-[1320px]">
        <SlidingGroup as="nav" className="desktop-nav" aria-label={t("Main navigation")}>
          {desktopDestinations.map((item) => (
            <Link key={item.href} href={item.href} prefetch aria-current={current(item)} data-icon-host="">
              <Icon name={item.icon} />
              {t(item.label)}
            </Link>
          ))}
          <Separator className="my-3 md:mx-3.5 md:my-2.5 md:data-[orientation=horizontal]:w-auto" />
          {desktopToolDestinations.map((item) => (
            <Link key={item.href} href={item.href} prefetch aria-current={current(item)} data-icon-host="">
              <Icon name={item.icon} />
              {t(item.label)}
            </Link>
          ))}
          <p>{t("Your learning records stay on this device.")}</p>
        </SlidingGroup>
        <PreferenceAttributes />
        <main id="main" data-world-screen={worldScreen ? "" : undefined} className="main-content w-full min-w-0 [overflow-wrap:anywhere]">
          {children}
        </main>
      </div>
      <SlidingGroup as="nav" ref={nav} className="bottom-nav" aria-label={t("Mobile navigation")}>
        {mobileDestinations.map((item) => (
          <Link key={item.href} href={item.href} prefetch aria-current={current(item)} data-icon-host="">
            <Icon name={item.icon} />
            <span>{t(item.label)}</span>
          </Link>
        ))}
      </SlidingGroup>
      {/* Mounted across navigations, so a conversation survives them; world screens only close it. */}
      {tutorEnabled ? <TutorProvider disabled={worldScreen}>{worldScreen ? null : <Tutor />}</TutorProvider> : null}
    </>
  );
}
