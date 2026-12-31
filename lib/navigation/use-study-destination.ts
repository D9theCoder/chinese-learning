"use client";
import { useEffect, useState } from "react";
import { db, type StudyDestination } from "@/lib/storage/db.client";
import { isStudyPath } from "./study-destination";

/** Reading position is navigation state; it never changes study completion.
 * Returns an English message key (or ""), which the caller translates at render time. */
export function useStudyDestination(destination: Omit<StudyDestination, "position" | "updatedAt"> | null) {
  const [error, setError] = useState("");
  const id = destination?.id;
  const href = destination?.href;
  const label = destination?.label;
  const itemId = destination?.itemId;
  useEffect(() => {
    if (!id || !href || !label || !isStudyPath(href)) return;
    let active = true;
    let restored = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const clean = new URL(href, window.location.origin);
    clean.searchParams.delete("resumeStudy");
    const path = `${clean.pathname}${clean.search}${clean.hash}`;
    async function save() {
      if (!restored) return;
      try {
        const visible = id === "express" && !itemId ? Array.from(document.querySelectorAll<HTMLElement>("[data-study-item]")).find((node) => node.getBoundingClientRect().bottom > 100)?.dataset.studyItem : undefined;
        await db.studyDestinations.put({ id: id!, href: path, label: label!, itemId: visible ?? itemId, position: Math.max(0, Math.round(window.scrollY)), updatedAt: new Date().toISOString() });
        if (active) setError("");
      } catch { if (active) setError("Your place could not be saved. Check that this browser can save site data."); }
    }
    void (async () => {
      try {
        if (new URLSearchParams(window.location.search).get("resumeStudy") === "1") {
          const previous = await db.studyDestinations.get(id);
          if (!active) return;
          if (previous?.href === path) {
            window.scrollTo({ top: previous.position, behavior: "instant" });
          }
        }
        restored = true;
        await save();
      } catch { if (active) setError("Your saved place could not be read. Check that this browser allows site data."); }
    })();
    function scroll() {
      clearTimeout(timer);
      timer = setTimeout(() => void save(), 350);
    }
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("pagehide", save);
    return () => {
      active = false;
      clearTimeout(timer);
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pagehide", save);
      void save();
    };
  }, [id, href, label, itemId]);
  return error;
}
