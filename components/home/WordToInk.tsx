"use client";
import { useEffect, useId, useMemo, useState } from "react";
import type { Geometry } from "@/lib/writing/geometry";
import { loadStrokeData } from "@/lib/writing/hanzi-loader";
import { PinyinText } from "@/components/ui/pinyin-text";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/LanguageProvider";

export type HomeWord = {
  hanzi: string;
  pinyin: string | null;
  meaning: string | null;
  /** Set for a learned word that is due: its answer stays hidden until it is inked. */
  fadingSince: number | null;
};

const DAY = 86_400_000;

/** Loads every character's strokes; null when one of them has none or the device is offline. */
function useWordStrokes(hanzi: string) {
  const [loaded, setLoaded] = useState<{ hanzi: string; strokes: Geometry[] | null }>();
  useEffect(() => {
    const control = new AbortController();
    Promise.all(Array.from(hanzi).map((character) => loadStrokeData(character, control.signal))).then(
      (results) => setLoaded({ hanzi, strokes: results.map(({ data }) => data) }),
      () => {
        if (!control.signal.aborted) setLoaded({ hanzi, strokes: null });
      },
    );
    return () => control.abort();
  }, [hanzi]);
  return loaded?.hanzi === hanzi ? loaded.strokes : undefined;
}

/** One character in red, with its first `inked` strokes drawn over in ink. */
function TracedCharacter({ geometry, inked }: { geometry: Geometry; inked: number }) {
  const id = useId();
  return (
    <svg viewBox="0 0 1024 1024" aria-hidden="true" focusable="false">
      <g transform="translate(0 900) scale(1 -1)">
        {geometry.strokes.map((path, index) => (
          <g key={index}>
            <path d={path} className="trace-stroke" />
            <clipPath id={`${id}-${index}`}>
              <path d={path} />
            </clipPath>
            {index < inked ? (
              <path
                d={`M${geometry.medians[index].map((point) => point.join(" ")).join("L")}`}
                pathLength={1}
                clipPath={`url(#${id}-${index})`}
                className="trace-brush"
              />
            ) : null}
          </g>
        ))}
      </g>
    </svg>
  );
}

/** The word Home puts forward, to ink stroke by stroke. Inking it is practice only: it records nothing. */
export function WordToInk({ word, now, onNext }: { word: HomeWord; now: number; onNext?: () => void }) {
  const t = useT();
  const strokes = useWordStrokes(word.hanzi);
  const [progress, setProgress] = useState({ hanzi: word.hanzi, inked: 0 });
  const inked = progress.hanzi === word.hanzi ? progress.inked : 0;
  const total = useMemo(() => (strokes ?? []).reduce((sum, { strokes: paths }) => sum + paths.length, 0), [strokes]);
  const setInked = (count: number) => setProgress({ hanzi: word.hanzi, inked: count });
  const done = strokes === null || (total > 0 && inked >= total);
  const fading = word.fadingSince !== null;
  const answered = done || !fading;
  const days = word.fadingSince === null ? 0 : Math.floor((now - word.fadingSince) / DAY);
  const characters = Array.from(word.hanzi);
  const before = (index: number) =>
    (strokes ?? []).slice(0, index).reduce((sum, { strokes: paths }) => sum + paths.length, 0);

  return (
    <section className="word-to-ink" aria-label={t("Word to ink")}>
      <Button
        type="button"
        variant="ghost"
        className="ink-sheet trace-sheet"
        data-characters={characters.length}
        disabled={!total}
        onClick={() => setInked(done ? 0 : inked + 1)}
        aria-label={done ? t("Trace {word} again", { word: word.hanzi }) : t("Ink {word}, stroke {number} of {total}", { word: word.hanzi, number: Math.min(inked, total) + 1, total })}
      >
        {strokes
          ? strokes.map((geometry, index) => (
              <TracedCharacter key={index} geometry={geometry} inked={Math.max(0, inked - before(index))} />
            ))
          : characters.map((character, index) => (
              <span key={index} className="zh ink-sheet-text" data-missing={strokes === null ? "" : undefined} aria-hidden="true">
                {character}
              </span>
            ))}
      </Button>
      <div className="ink-answer" aria-live="polite">
        {answered ? (
          <>
            {word.pinyin ? (
              <p className="ink-answer-pinyin">
                <PinyinText>{word.pinyin}</PinyinText>
              </p>
            ) : null}
            <p className="ink-answer-meaning">{word.meaning}</p>
          </>
        ) : (
          <p className="ink-answer-meaning">{t("What does it mean?")}</p>
        )}
        {done && strokes && !fading ? null : (
          <p>
            {fading
              ? days < 1
                ? t("Fading since today.")
                : t(days === 1 ? "Fading for {count} day." : "Fading for {count} days.", { count: days })
              : t("A word to trace.")}
          </p>
        )}
        {strokes === null ? null : (
          <p className="ink-answer-hint">
            {!done
              ? t("Tap the character to ink it.")
              : fading
                ? t("Inked for practice. Review it to keep it dark.")
                : t("Inked for practice. Nothing is recorded.")}
          </p>
        )}
        {/* One button for both steps, never disabled, so it keeps the focus when the last stroke
            lands and while the next word loads. Pressed before the strokes arrive, it inks them then. */}
        {!done || onNext ? (
          <Button type="button" variant="link" onClick={() => (done ? onNext?.() : setInked(Infinity))}>
            {done ? t("Next word") : t("Ink it all")}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
