"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { languageCookieSyncedEvent } from "./index";

/** Re-renders server components after the language cookie changes, so translated
 * source content follows the interface language. Mounted once in the root layout. */
export function LanguageRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => router.refresh();
    window.addEventListener(languageCookieSyncedEvent, refresh);
    return () => window.removeEventListener(languageCookieSyncedEvent, refresh);
  }, [router]);
  return null;
}
