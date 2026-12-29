type Shape = "slip" | "cell" | "pip" | "seal";

export type Particle = {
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

const STEP = 1 / 120;
const GRAVITY = 980;
// Tuned so cannon pieces clear a 720–915px viewport in about 2.2s (90th percentile).
const DRAG = 0.8;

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

export function popParticles(x: number, y: number, count: number, colors: string[]) {
  return Array.from({ length: count }, () =>
    makeParticle(x, y, -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3, 260 + Math.random() * 300, colors, Math.random() * 0.06),
  );
}

export function cannonParticles(width: number, height: number, count: number, colors: string[]) {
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

/** Moves every piece by one drawn frame: slices of at most STEP that add up to
 * the whole frame, so pieces move on every frame of a display of any refresh rate. */
export function advance(pieces: readonly Particle[], dt: number) {
  for (let left = dt; left > 1e-6; left -= STEP) {
    for (const piece of pieces) step(piece, Math.min(STEP, left));
  }
}
