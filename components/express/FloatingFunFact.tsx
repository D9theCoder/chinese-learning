"use client";
import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { BrandMark } from "@/components/brand/BrandMark";
import { CloseIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { PinyinText } from "@/components/ui/pinyin-text";
import { T } from "@/components/ui/T";
import { useT } from "@/lib/i18n/LanguageProvider";
import { getDailyFunFact, localDateKey } from "@/lib/express/study-aids";
import { readPreference, savePreference, useAppPreferences } from "@/lib/storage/preferences";

function stillMotion() {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.celebrations === "off"
  );
}

/**
 * The day's fun fact as a paper note carried by Ge-chan. It drifts across the
 * lower third of the page once per day per device (Home and Express Learn
 * only) and pauses while hovered, focused or open. Under reduced motion or
 * with Celebrations off it waits, still, in the lower right corner. Escape or
 * the close button dismisses it until tomorrow; the session recap keeps the
 * fact either way.
 */
export function FloatingFunFact() {
  const t = useT();
  const preferences = useAppPreferences();
  const fact = useMemo(() => getDailyFunFact(), []);
  const today = useMemo(() => localDateKey(new Date()), []);
  const seen = useLiveQuery(async () => {
    try {
      return (await readPreference("funFactSeen")) ?? "";
    } catch {
      return "";
    }
  }, []);
  const [phase, setPhase] = useState<"waiting" | "shown" | "gone">("waiting");
  const [still, setStill] = useState(false);
  const [open, setOpen] = useState(false);
  const eligible = Boolean(fact) && preferences?.funFact === true && seen !== undefined && seen !== today;

  useEffect(() => {
    if (!eligible || phase !== "waiting") return;
    // Enter about a second after the page settles.
    const timer = setTimeout(() => {
      setStill(stillMotion());
      setPhase("shown");
    }, 1100);
    return () => clearTimeout(timer);
  }, [eligible, phase]);

  if (!fact) return null;
  const leave = () => {
    setPhase("gone");
    // Once per day per device: the note does not return until tomorrow.
    void savePreference("funFactSeen", today).catch(() => undefined);
  };
  // The live region stays mounted empty so its text is announced, once, when the note arrives.
  const announcement = (
    <p className="sr-only" role="status">
      {phase === "shown" ? t("Fun fact of the day: {title}", { title: fact.title }) : ""}
    </p>
  );
  if (phase !== "shown") return announcement;
  return (
    <>
    {announcement}
    <aside
      className="fun-fact-float"
      data-still={still || undefined}
      data-open={open || undefined}
      aria-label={t("Fun fact of the day")}
      onAnimationEnd={(event) => {
        if (event.animationName === "fun-fact-drift") leave();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          leave();
        }
      }}
    >
      <div className="fun-fact-bob">
        <BrandMark size={52} className="fun-fact-mascot" />
        <div className="fun-fact-note">
          <Button
            variant="ghost"
            className="fun-fact-toggle"
            aria-expanded={open}
            aria-controls="fun-fact-body"
            onClick={() => setOpen((value) => !value)}
          >
            <span className="fun-fact-eyebrow">
              <T>Fun fact</T>
              <span className="bubble-attribution">{t("Study tip")}</span>
            </span>
            <span className="fun-fact-title">{fact.title}</span>
            {fact.hanzi ? (
              <span className="fun-fact-hanzi">
                <span className="zh" lang="zh-Hans">{fact.hanzi}</span>{" "}
                {fact.pinyin ? (
                  <span className="pinyin">
                    <PinyinText>{fact.pinyin}</PinyinText>
                  </span>
                ) : null}
              </span>
            ) : null}
          </Button>
          {open ? (
            <p id="fun-fact-body" className="fun-fact-body">
              {fact.body}
            </p>
          ) : null}
          <Button variant="ghost" size="icon" className="fun-fact-close" aria-label={t("Dismiss fun fact")} onClick={leave}>
            <CloseIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
    </>
  );
}
