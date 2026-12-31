"use client";
import Link from "next/link";
import { brandName } from "@/components/brand/BrandMark";
import { HeaderSearch } from "@/components/layout/StudyBar";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useInsertionEffect, useRef, type ReactNode, type RefObject } from "react";
import { PreferenceAttributes } from "./PreferenceAttributes";
import { Separator } from "@/components/ui/separator";
import { Tutor } from "@/components/tutor/Tutor";
import { TutorProvider } from "@/components/tutor/TutorProvider";
import { tutorEnabled } from "@/lib/tutor/enabled";
import { useT } from "@/lib/i18n/LanguageProvider";
import { summarizeReviewCards } from "@/lib/review/summary";
import { useNow, useReviewCards } from "@/lib/review/use-ink";
import { isWorldScreenPath } from "@/lib/express/routes";
import { SlidingGroup } from "@/components/ui/sliding-group";
import {
  mainDestinations,
  matchesDestination,
  settingsDestination,
  toolDestinations,
  type Destination,
} from "@/lib/navigation/destinations";

/** How many reviews wait, beside the Review tab. Nothing due shows nothing. */
function DueCount() {
  const t = useT();
  const cards = useReviewCards();
  const now = useNow();
  const due = cards ? summarizeReviewCards(cards, now).due.length : 0;
  if (!due) return null;
  return (
    <span className="nav-due">
      <span aria-hidden="true">{due}</span>
      <span className="sr-only">{t(due === 1 ? "{count} review due" : "{count} reviews due", { count: due })}</span>
    </span>
  );
}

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
  // the phone header, the search field and the tutor are not rendered at all.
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
      {worldScreen ? null : (
        <header ref={header} className="app-header">
          <Link href="/" className="brand" aria-label={t("{name}, home", { name: brandName })}>{brandName}</Link>
          <Link href="/vocabulary" className="header-link header-search-link" aria-current={pathname === "/vocabulary" ? "page" : undefined}>
            {t("Search")}
          </Link>
          <Link href={settingsDestination.href} className="header-link header-settings" aria-current={current(settingsDestination)}>
            {t("Settings")}
          </Link>
        </header>
      )}
      <div className="app-layout">
        <div className="app-rail">
          <Link href="/" className="brand" aria-label={t("{name}, home", { name: brandName })}>{brandName}</Link>
          <SlidingGroup as="nav" className="desktop-nav" aria-label={t("Main navigation")}>
            {mainDestinations.map((item) => (
              <Link key={item.href} href={item.href} prefetch aria-current={current(item)} data-glyph={item.glyph}>
                {t(item.label)}
                {item.href === "/review" ? <DueCount /> : null}
              </Link>
            ))}
            <Separator className="nav-separator" />
            {toolDestinations.map((item) => (
              <Link key={item.href} href={item.href} prefetch aria-current={current(item)}>
                {t(item.label)}
              </Link>
            ))}
          </SlidingGroup>
          {worldScreen ? null : (
            <>
              <Suspense fallback={<div className="study-bar-search" />}>
                <HeaderSearch />
              </Suspense>
              <p>{t("Your learning records stay on this device.")}</p>
            </>
          )}
        </div>
        <PreferenceAttributes />
        <main id="main" data-world-screen={worldScreen ? "" : undefined} className="main-content w-full min-w-0 [overflow-wrap:anywhere]">
          {children}
        </main>
      </div>
      <SlidingGroup as="nav" ref={nav} className="bottom-nav" aria-label={t("Mobile navigation")}>
        {mainDestinations.map((item) => (
          <Link key={item.href} href={item.href} prefetch aria-current={current(item)} data-glyph={item.glyph}>
            <span>{t(item.label)}</span>
          </Link>
        ))}
      </SlidingGroup>
      {/* Mounted across navigations, so a conversation survives them; world screens only close it. */}
      {tutorEnabled ? <TutorProvider disabled={worldScreen}>{worldScreen ? null : <Tutor />}</TutorProvider> : null}
    </>
  );
}
