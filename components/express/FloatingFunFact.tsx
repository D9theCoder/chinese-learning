"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { useT } from "@/lib/i18n/LanguageProvider";
import { getFunFactAt } from "@/lib/express/study-aids";
import { readPreference, savePreference, useAppPreferences } from "@/lib/storage/preferences";
import { GeChan, type GeChanLeave } from "./GeChan";

/** Away time after the note was shown (and left by itself) or was closed. */
const restAfterShownMs = 20 * 60 * 1000;
const restAfterDismissMs = 90 * 60 * 1000;

/**
 * A fun fact carried by Ge-chan, docked at the bottom of Home and Express
 * Learn. It returns through the day, a different fact each time, about every
 * twenty minutes of visits; closing it rests it for ninety minutes. The fun
 * fact setting turns it off, and the session recap keeps the daily fact either way.
 */
export function FloatingFunFact() {
  const t = useT();
  const preferences = useAppPreferences();
  const fact = useMemo(() => getFunFactAt(), []);
  const rested = useLiveQuery(async () => {
    try {
      const time = Date.parse(String((await readPreference("funFactSeen")) ?? ""));
      return Number.isNaN(time) || time <= Date.now();
    } catch {
      return true;
    }
  }, []);
  const [phase, setPhase] = useState<"waiting" | "shown" | "gone">("waiting");
  const eligible = Boolean(fact) && preferences?.funFact === true && rested === true;

  useEffect(() => {
    if (!eligible || phase !== "waiting") return;
    // Enter about a second after the page settles, and rest at once so a second tab or screen stays quiet.
    const timer = setTimeout(() => {
      setPhase("shown");
      void savePreference("funFactSeen", new Date(Date.now() + restAfterShownMs).toISOString()).catch(() => undefined);
    }, 1100);
    return () => clearTimeout(timer);
  }, [eligible, phase]);

  if (!fact || phase !== "shown") return null;
  const leave = (reason: GeChanLeave) => {
    setPhase("gone");
    if (reason === "dismissed") {
      void savePreference("funFactSeen", new Date(Date.now() + restAfterDismissMs).toISOString()).catch(() => undefined);
    }
  };
  return (
    <GeChan
      eyebrow="Fun fact"
      attribution={t("Study tip")}
      title={fact.title}
      hanzi={fact.hanzi}
      pinyin={fact.pinyin}
      body={fact.body}
      label={t("Fun fact of the day")}
      announcement={t("Fun fact of the day: {title}", { title: fact.title })}
      onLeave={leave}
    />
  );
}
