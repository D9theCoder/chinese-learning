"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { advance, cannonParticles, popParticles, type Particle } from "./confetti-particles";

export type ConfettiTier = "pop" | "cannons";
const colorTokens = ["--gold", "--glow", "--cinnabar", "--accent", "--selected-border", "--surface"];

function readColors(element: Element) {
  const style = getComputedStyle(element);
  return colorTokens.map((token) => style.getPropertyValue(token).trim() || "#e3b54f");
}

function draw(context: CanvasRenderingContext2D, particle: Particle, fade: number) {
  if (particle.delay > 0) return;
  context.save();
  context.globalAlpha = fade;
  context.translate(particle.x, particle.y);
  context.rotate(particle.angle);
  context.fillStyle = particle.color;
  if (particle.shape === "pip") {
    context.beginPath();
    context.arc(0, 0, particle.w / 2, 0, Math.PI * 2);
    context.fill();
  } else {
    const flutter = Math.cos(particle.spin);
    const w = particle.w * Math.max(0.12, Math.abs(flutter));
    context.fillRect(-w / 2, -particle.h / 2, w, particle.h);
    if (particle.shape === "seal") {
      // A cinnabar seal square with a pale inner stroke.
      context.strokeStyle = "rgba(255,255,255,0.65)";
      context.lineWidth = 1;
      context.strokeRect(-w / 2 + 2, -particle.h / 2 + 2, Math.max(0, w - 4), particle.h - 4);
    }
  }
  context.restore();
}

const noSubscription = () => () => undefined;

function celebrationsAllowed(tier: ConfettiTier): ConfettiTier | null {
  if (typeof window === "undefined") return null;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return null;
  const level = document.documentElement.dataset.celebrations;
  if (level === "off") return null;
  // Subtle keeps the small pop only.
  if (level === "subtle") return "pop";
  return tier;
}

/**
 * Paper confetti on a canvas. `pop` bursts from the middle of its positioned
 * parent (a clean character); `cannons` fires from the lower corners of the
 * viewport (a met goal, a cleared quiz). Mount it with a fresh `key` per
 * celebration; the canvas is removed when the last piece is gone, and nothing
 * draws at all under reduced motion or when Celebrations are off.
 */
export function Confetti({
  count,
  tier = "pop",
  onDone,
}: {
  count?: number;
  tier?: ConfettiTier;
  onDone?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const [active, setActive] = useState(true);
  // Rendering waits for the client so a portal target exists.
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!mounted) return;
    const canvas = canvasRef.current;
    const mode = celebrationsAllowed(tier);
    const context = canvas?.getContext("2d");
    if (!canvas || !mode || !context) {
      queueMicrotask(() => {
        setActive(false);
        done.current?.();
      });
      return;
    }
    // Both tiers draw on one fixed, viewport-sized canvas, so nothing can widen
    // the page or a scrolling sheet; the pop starts from its anchor's box.
    const box = { width: innerWidth, height: innerHeight };
    const origin = anchorRef.current?.getBoundingClientRect();
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(box.width * ratio);
    canvas.height = Math.round(box.height * ratio);
    context.scale(ratio, ratio);
    const colors = readColors(canvas);
    const pieces =
      mode === "cannons"
        ? cannonParticles(box.width, box.height, count ?? 90, colors)
        : popParticles(
            origin ? origin.left + origin.width / 2 : box.width / 2,
            origin ? origin.top + origin.height * 0.45 : box.height * 0.45,
            Math.min(count ?? 24, 30),
            colors,
          );
    // A safety cap only: cannons end when the last piece has fallen past the edge.
    const limit = mode === "cannons" ? 3.5 : 1;
    let frame = 0;
    let last = performance.now();
    let elapsed = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;
      advance(pieces, dt);
      context.clearRect(0, 0, box.width, box.height);
      let alive = 0;
      for (const piece of pieces) {
        // Cannon pieces fall past the bottom edge; the pop fades out in place.
        const gone = piece.y > box.height + 24 && piece.vy > 0 && piece.delay <= 0;
        if (gone) continue;
        alive++;
        const fade = mode === "pop" ? Math.max(0, 1 - Math.max(0, piece.life - 0.55) / 0.35) : 1;
        if (fade > 0) draw(context, piece, fade);
      }
      if (elapsed < limit && alive) {
        frame = requestAnimationFrame(tick);
      } else {
        setActive(false);
        done.current?.();
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // A celebration runs once per mount; remount with a new key for another.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);
  if (!active) return null;
  // The canvas renders at the body: a transformed ancestor (an animated sheet)
  // would otherwise confine a fixed canvas. The anchor marks where a pop starts.
  return (
    <>
      {tier === "pop" ? <span ref={anchorRef} className="confetti-anchor" aria-hidden="true" /> : null}
      {mounted
        ? createPortal(<canvas ref={canvasRef} aria-hidden="true" className="confetti-canvas" data-tier={tier} />, document.body)
        : null}
    </>
  );
}
