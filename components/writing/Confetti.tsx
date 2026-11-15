"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";

const confettiPieceClass =
  "confetti-piece absolute -top-[3px] -left-1 h-1.5 w-2 rounded-(--radius-control) opacity-0 animate-[confetti-fall_1.7s_var(--motion-ease-out)_var(--delay,0ms)_forwards] data-[wide]:h-[5px] data-[wide]:w-[11px]";

const palette = ["var(--gold)", "var(--glow)", "var(--cinnabar)", "var(--accent)", "var(--writing-ink)"];

type Piece = { dx: number; dy: number; rotate: number; delay: number; color: string; wide: boolean };

function makePieces(count: number): Piece[] {
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.25;
    const speed = 90 + Math.random() * 150;
    return {
      dx: Math.cos(angle) * speed,
      dy: Math.sin(angle) * speed,
      rotate: (Math.random() - 0.5) * 900,
      delay: Math.random() * 120,
      color: palette[index % palette.length],
      wide: Math.random() > 0.5,
    };
  });
}

/**
 * One burst of paper confetti. Mount it with a fresh `key` per celebration; it
 * removes itself after the fall. Hidden under reduced motion (see app/styles/reader.css).
 */
export function Confetti({ count = 36, onDone }: { count?: number; onDone?: () => void }) {
  const [pieces] = useState(() => makePieces(count));
  // Keep the latest callback without restarting the timer on every parent render.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    const timer = setTimeout(() => done.current?.(), 2200);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div
      className="absolute top-[45%] left-1/2 z-[5] pointer-events-none size-0 motion-reduce:hidden"
      aria-hidden="true"
    >
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={confettiPieceClass}
          data-wide={piece.wide || undefined}
          style={
            {
              "--dx": `${piece.dx}px`,
              "--dy": `${piece.dy}px`,
              "--rot": `${piece.rotate}deg`,
              "--delay": `${piece.delay}ms`,
              background: piece.color,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
