"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

export type ConfettiTier = "pop" | "cannons";
type Shape = "slip" | "cell" | "pip" | "seal";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Spin around the long axis; the drawn width follows its cosine (flutter). */
  spin: number;
  spinSpeed: number;
  angle: number;
  angleSpeed: number;
  swayPhase: number;
  swaySpeed: number;
  w: number;
  h: number;
  shape: Shape;
  color: string;
  /** Seconds before this piece leaves its origin (cannon waves). */
  delay: number;
  life: number;
};

const colorTokens = ["--gold", "--glow", "--cinnabar", "--accent", "--selected-border", "--surface"];
const STEP = 1 / 120;
const GRAVITY = 980;
// Tuned so cannon pieces clear a 720–915px viewport in about 2.2s (90th percentile).
const DRAG = 0.8;

function readColors(element: Element) {
  const style = getComputedStyle(element);
  return colorTokens.map((token) => style.getPropertyValue(token).trim() || "#e3b54f");
}

function pick<T>(list: readonly T[]) {
  return list[Math.floor(Math.random() * list.length)];
}

function makeParticle(x: number, y: number, angle: number, speed: number, colors: string[], delay: number): Particle {
  const roll = Math.random();
  // Paper slips most often, then square cells and gold pips; a few seal squares.
  const shape: Shape = roll < 0.45 ? "slip" : roll < 0.72 ? "cell" : roll < 0.92 ? "pip" : "seal";
  const size = shape === "slip" ? [5, 11] : shape === "cell" ? [7, 7] : shape === "pip" ? [6, 6] : [9, 9];
  const scale = 0.8 + Math.random() * 0.5;
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    spin: Math.random() * Math.PI * 2,
    spinSpeed: 6 + Math.random() * 10,
    angle: Math.random() * Math.PI * 2,
    angleSpeed: (Math.random() - 0.5) * 8,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 2 + Math.random() * 3,
    w: size[1] * scale,
    h: size[0] * scale,
    shape,
    color: shape === "pip" ? colors[0] : shape === "seal" ? colors[2] : pick(colors),
    delay,
    life: 0,
  };
}

function popParticles(x: number, y: number, count: number, colors: string[]) {
  return Array.from({ length: count }, () =>
    makeParticle(x, y, -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3, 260 + Math.random() * 300, colors, Math.random() * 0.06),
  );
}

function cannonParticles(width: number, height: number, count: number, colors: string[]) {
  const perWave = Math.round(count / 6);
  const particles: Particle[] = [];
  for (let wave = 0; wave < 3; wave++) {
    for (const side of [-1, 1]) {
      // Lower corners, firing up and inward.
      const x = side < 0 ? 0 : width;
      const base = side < 0 ? -Math.PI * 0.32 : -Math.PI * 0.68;
      for (let index = 0; index < perWave; index++) {
        const speed = (0.9 + Math.random() * 0.55) * Math.min(1500, 520 + height * 0.9);
        particles.push(makeParticle(x, height + 6, base + (Math.random() - 0.5) * 0.5, speed, colors, wave * 0.1 + Math.random() * 0.04));
      }
    }
  }
  return particles;
}

function step(particle: Particle, dt: number) {
  if (particle.delay > 0) {
    particle.delay -= dt;
    return;
  }
  particle.life += dt;
  const drag = Math.exp(-DRAG * dt);
  particle.vx *= drag;
  particle.vy = particle.vy * drag + GRAVITY * dt * (particle.shape === "pip" ? 1.4 : 1.15);
  particle.swayPhase += particle.swaySpeed * dt;
  particle.x += (particle.vx + Math.sin(particle.swayPhase) * 38) * dt;
  particle.y += particle.vy * dt;
  particle.spin += particle.spinSpeed * dt;
  particle.angle += particle.angleSpeed * dt;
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
      // Slices of at most STEP that add up to the whole frame, so the pieces
      // move on every frame of a display of any refresh rate.
      for (let left = dt; left > 1e-6; left -= STEP) {
        for (const piece of pieces) step(piece, Math.min(STEP, left));
      }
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
