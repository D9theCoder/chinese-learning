import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from "three";

/**
 * The boss fight's 3D effects, drawn in the boss's own scene (`boss.ts`):
 *
 * - **Talisman shield**: one paper card per question in a slowly turning,
 *   tilted ring around the boss. In the intro the cards form one by one; when
 *   a question is left forward its card burns away from the bottom up, an
 *   ember edge eating the paper and a few sparks rising. The cards never see
 *   answers, so a right and a wrong answer burn the same.
 * - **Reveal reactions**: a hit is a white brush slash across the boss with a
 *   burst of gold sparks, a partial hit a thinner gold slash glancing off its
 *   upper right, a miss a grey swish passing beside it (the boss dodges; its
 *   recoil and dodge are in `boss.ts`).
 *
 * Every effect is a function of wall-clock start times, so a held or
 * reduced-motion picture shows the settled state: burned cards gone, no slash.
 */

/** How long a card takes to burn away. */
export const CARD_BURN_SECONDS = 0.65;
/** One card forming in the intro, and the gap between cards. */
const FORM_SECONDS = 0.28;
const FORM_STAGGER = 0.07;
/** A reveal beat's slash and sparks. */
export const REACTION_SECONDS = { hit: 0.42, partial: 0.42, miss: 0.46 } as const;
export type ReactionKind = keyof typeof REACTION_SECONDS;

/** The ring: radius and height in the boss's units, tilted so the front cards pass under its face. */
const RING_RADIUS = 0.84;
const RING_Y = 0.6;
const RING_TILT = 0.34;
const CARD_W = 0.2;
const CARD_H = 0.34;

const PALETTE = {
  boss: { paper: "#f4e6c8", seal: "#c83b2e", edge: "#7a4a2a" },
  // The shadow duel keeps its ink-violet (Neon's design notes).
  shadow: { paper: "#4a4270", seal: "#8f72d4", edge: "#1e1c36" },
};

const CARD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const CARD_FRAGMENT = /* glsl */ `
uniform vec3 uPaper;
uniform vec3 uSeal;
uniform vec3 uEdge;
uniform float uBurn;
uniform float uSeed;
uniform float uAlpha;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** A soft-edged box: 1 inside |p - c| < half. */
float box(vec2 p, vec2 c, vec2 half_) {
  vec2 d = abs(p - c) - half_;
  vec2 w = fwidth(p);
  return (1.0 - smoothstep(-w.x, w.x, d.x)) * (1.0 - smoothstep(-w.y, w.y, d.y));
}
void main() {
  vec2 uv = vUv;
  // Fibrous paper, a little darker towards its edges.
  vec3 col = uPaper * (0.88 + 0.1 * noise(uv * vec2(18.0, 30.0) + uSeed) + 0.06 * noise(uv * vec2(70.0, 9.0) + uSeed));
  col *= 0.9 + 0.14 * smoothstep(0.0, 0.45, min(uv.x, 1.0 - uv.x));
  // A ruled frame with a square knot in each corner.
  float frame = box(uv, vec2(0.5), vec2(0.38, 0.43)) - box(uv, vec2(0.5), vec2(0.34, 0.405));
  col = mix(col, uSeal, clamp(frame, 0.0, 1.0) * 0.85);
  vec2 corner = vec2(abs(uv.x - 0.5), abs(uv.y - 0.5));
  col = mix(col, uSeal, box(corner, vec2(0.36, 0.42), vec2(0.065, 0.04)));
  // The seal: a ringed stamp with a cross at its heart.
  vec2 at = (uv - vec2(0.5, 0.80)) * vec2(1.0, 1.7);
  float r = length(at);
  float ring = (1.0 - smoothstep(0.17, 0.19, r)) * smoothstep(0.11, 0.13, r);
  float heart = max(box(at, vec2(0.0), vec2(0.095, 0.024)), box(at, vec2(0.0), vec2(0.026, 0.095)));
  col = mix(col, uSeal, max(ring, heart));
  // Three knots of brush strokes down the middle (marks, not writing).
  float ink = 0.0;
  for (int g = 0; g < 3; g++) {
    vec2 c = vec2(0.5, 0.60 - float(g) * 0.15);
    for (int k = 0; k < 3; k++) {
      float h = hash(vec2(float(g) * 3.0 + float(k), floor(uSeed) + 1.0));
      vec2 off = vec2((hash(vec2(h, 2.0)) - 0.5) * 0.16, (float(k) - 1.0) * 0.038);
      vec2 size = h > 0.35 ? vec2(0.09 + h * 0.07, 0.011) : vec2(0.028, 0.036);
      ink = max(ink, box(uv, c + off, size));
    }
    ink = max(ink, box(uv, c + vec2((hash(vec2(float(g), floor(uSeed) + 7.0)) - 0.5) * 0.2, 0.0), vec2(0.022, 0.052)));
  }
  col = mix(col, uSeal * 0.82, ink);
  // A zigzag hem at the foot.
  float zig = abs(uv.y - 0.145 - abs(fract(uv.x * 5.0) - 0.5) * 0.05);
  col = mix(col, uSeal, (1.0 - smoothstep(0.008, 0.018, zig)) * step(0.2, uv.x) * step(uv.x, 0.8));
  float border = 1.0 - smoothstep(0.035, 0.06, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)));
  col = mix(col, uEdge, border * 0.55);
  if (!gl_FrontFacing) col *= 0.72;
  // Burning from the bottom up, along a ragged front.
  float front = uBurn * 1.3 - 0.12 + (noise(uv * vec2(7.0, 4.0) + uSeed) - 0.5) * 0.28;
  float d = uv.y - front;
  if (d < 0.0) discard;
  float charred = 1.0 - smoothstep(0.0, 0.14, d);
  col = mix(col, vec3(0.1, 0.07, 0.06), charred * 0.85 * step(0.001, uBurn));
  float ember = (1.0 - smoothstep(0.0, 0.04, d)) * step(0.001, uBurn);
  col += vec3(1.0, 0.55, 0.16) * ember * 1.6;
  gl_FragColor = vec4(col, uAlpha);
}
`;

const SLASH_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uProgress;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  // A brush stroke drawn left to right: its head at uProgress, a tapering tail behind.
  float head = uProgress * 1.25;
  float along = vUv.x;
  if (along > head || along < head - 1.0) discard;
  float taper = sin(3.1415927 * clamp(along, 0.0, 1.0));
  float across = abs(vUv.y - 0.5) * 2.0;
  // Bristles: uneven streaks along the stroke, dry towards its tail and edges.
  float lane = floor(vUv.y * 22.0);
  float bristle = fract(sin(lane * 91.7) * 43758.5453);
  float body = 1.0 - smoothstep(taper * (0.55 + 0.35 * bristle), taper * (0.8 + 0.35 * bristle), across);
  float tail = smoothstep(head - 1.0, head - 0.4, along);
  float dry = mix(1.0, 0.55 + 0.45 * step(0.35, fract(bristle * 7.0 + along * (1.0 + bristle))), smoothstep(head - 0.15, head - 0.8, along));
  gl_FragColor = vec4(uColor, body * tail * dry * uAlpha);
}
`;

const SPARK_VERTEX = /* glsl */ `
attribute float aLife;
uniform float uSize;
varying float vLife;
void main() {
  vLife = aLife;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = uSize * (0.4 + 0.6 * aLife) / -view.z;
  gl_Position = projectionMatrix * view;
}
`;

const SPARK_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying float vLife;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = (1.0 - smoothstep(0.3, 1.0, d)) * vLife;
  if (a <= 0.001) discard;
  gl_FragColor = vec4(uColor * a, a);
}
`;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

type Spark = { x: number; y: number; z: number; vx: number; vy: number; vz: number; born: number; life: number };

export type BossEffects = {
  group: Group;
  /** Shows `count` cards, the first `cracked` burned; seeds a new shield without burning. */
  setShield(shield: { count: number; cracked: number } | null, shadow: boolean, now: number, form: boolean): void;
  /** Plays one reveal beat from `now`. */
  react(kind: ReactionKind, now: number): void;
  /** Stops any reveal beat (the reveal ended or was skipped). */
  stopReaction(): void;
  /** The current reaction for the boss's recoil or dodge: kind and progress 0 to 1, or null. */
  reaction(now: number, live: boolean): { kind: ReactionKind; progress: number } | null;
  /** The latest card burn's age in ms, for the boss's flame flare, or null. */
  burnAge(now: number): number | null;
  /**
   * Poses everything at `now` (ms) on the boss clock `time`; `live` false
   * shows the settled picture. `pixels` is the boss square's size in device
   * pixels, so sparks keep their size on screen.
   */
  update(now: number, time: number, live: boolean, pixels: number): void;
  /** True while a card forms or burns, or a beat plays. */
  busy(now: number): boolean;
  dispose(): void;
};

export function createBossEffects(): BossEffects {
  const group = new Group();
  const ring = new Group();
  ring.position.y = RING_Y;
  ring.rotation.x = RING_TILT;
  group.add(ring);

  const cardGeometry = new PlaneGeometry(CARD_W, CARD_H);
  let cards: { mesh: Mesh; material: ShaderMaterial }[] = [];
  let count = 0;
  let cracked = 0;
  let shadowPalette = false;
  /** When each burning card was left (ms), by index. */
  const burns = new Map<number, number>();
  let formStart: number | null = null;

  const slashGeometry = new PlaneGeometry(1, 1);
  const slashMaterial = new ShaderMaterial({
    vertexShader: CARD_VERTEX,
    fragmentShader: SLASH_FRAGMENT,
    uniforms: { uColor: { value: new Color("#f4f4f0") }, uProgress: { value: 0 }, uAlpha: { value: 0 } },
    transparent: true,
    depthTest: false,
    depthWrite: false,
    side: DoubleSide,
    blending: NormalBlending,
  });
  const slash = new Mesh(slashGeometry, slashMaterial);
  slash.visible = false;
  slash.renderOrder = 10;
  group.add(slash);
  let beat: { kind: ReactionKind; start: number } | null = null;

  const SPARKS = 48;
  const sparkPositions = new Float32Array(SPARKS * 3);
  const sparkLife = new Float32Array(SPARKS);
  const sparkGeometry = new BufferGeometry();
  sparkGeometry.setAttribute("position", new BufferAttribute(sparkPositions, 3));
  sparkGeometry.setAttribute("aLife", new BufferAttribute(sparkLife, 1));
  const sparkMaterial = new ShaderMaterial({
    vertexShader: SPARK_VERTEX,
    fragmentShader: SPARK_FRAGMENT,
    uniforms: { uColor: { value: new Color("#ffd27a") }, uSize: { value: 90 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const sparks = new Points(sparkGeometry, sparkMaterial);
  sparks.frustumCulled = false;
  sparks.renderOrder = 11;
  group.add(sparks);
  const live: Spark[] = [];
  let seed = 1;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const burst = (x: number, y: number, z: number, n: number, speed: number, now: number, up = 0) => {
    for (let i = 0; i < n; i++) {
      const a = random() * Math.PI * 2;
      const lift = (random() - 0.3) * speed;
      const s = speed * (0.5 + random() * 0.6);
      live.push({ x, y, z, vx: Math.cos(a) * s, vy: lift + up, vz: Math.sin(a) * s * 0.6 + 0.2, born: now, life: 0.35 + random() * 0.3 });
    }
    while (live.length > SPARKS) live.shift();
  };

  const disposeCards = () => {
    for (const card of cards) {
      ring.remove(card.mesh);
      card.material.dispose();
    }
    cards = [];
  };

  const buildCards = (n: number, shadow: boolean) => {
    disposeCards();
    const palette = shadow ? PALETTE.shadow : PALETTE.boss;
    for (let k = 0; k < n; k++) {
      const material = new ShaderMaterial({
        vertexShader: CARD_VERTEX,
        fragmentShader: CARD_FRAGMENT,
        uniforms: {
          uPaper: { value: new Color(palette.paper) },
          uSeal: { value: new Color(palette.seal) },
          uEdge: { value: new Color(palette.edge) },
          uBurn: { value: 0 },
          uSeed: { value: k * 3.7 + 1.3 },
          uAlpha: { value: 1 },
        },
        transparent: true,
        side: DoubleSide,
      });
      const mesh = new Mesh(cardGeometry, material);
      ring.add(mesh);
      cards.push({ mesh, material });
    }
  };

  const reactionAt = (now: number, liveNow: boolean) => {
    if (!beat || !liveNow) return null;
    const progress = (now - beat.start) / 1000 / REACTION_SECONDS[beat.kind];
    return progress >= 1 ? null : { kind: beat.kind, progress: Math.max(0, progress) };
  };

  /** The card burning now and how far along (0 to 1), or settled. */
  const burnOf = (index: number, now: number, liveNow: boolean) => {
    const start = burns.get(index);
    if (start === undefined || !liveNow) return null;
    const p = (now - start) / 1000 / CARD_BURN_SECONDS;
    return p >= 1 ? null : Math.max(0, p);
  };

  return {
    group,
    setShield(shield, shadow, now, form) {
      if (!shield || shield.count <= 0) {
        disposeCards();
        count = 0;
        cracked = 0;
        burns.clear();
        formStart = null;
        return;
      }
      const next = Math.min(Math.max(0, shield.cracked), shield.count);
      if (shield.count !== count || shadow !== shadowPalette || cards.length === 0) {
        // A new shield (or the other palette): seed it as it stands, without burning.
        buildCards(shield.count, shadow);
        count = shield.count;
        shadowPalette = shadow;
        cracked = next;
        burns.clear();
        formStart = form ? now : null;
        return;
      }
      if (next > cracked) {
        // Left forward: each newly left question's card burns, and sparks rise from it.
        for (let k = cracked; k < next; k++) burns.set(k, now);
      } else if (next < cracked) {
        // A retry: the shield stands again and re-forms.
        burns.clear();
        formStart = now;
      }
      cracked = next;
    },
    react(kind, now) {
      beat = { kind, start: now };
      const strength = kind === "hit" ? 1 : kind === "partial" ? 0.45 : 0;
      if (strength > 0) {
        const [x, y] = kind === "hit" ? [0, 0.82] : [0.34, 1.12];
        burst(x, y, 0.7, Math.round(16 * strength) + 2, 1.6 * (0.6 + 0.4 * strength), now);
      }
    },
    stopReaction() {
      beat = null;
    },
    reaction: reactionAt,
    burnAge(now) {
      let latest: number | null = null;
      for (const start of burns.values()) latest = latest === null ? start : Math.max(latest, start);
      return latest === null ? null : now - latest;
    },
    update(now, time, liveNow, pixels) {
      sparkMaterial.uniforms.uSize.value = pixels * 0.13;
      // The ring turns slowly on the boss clock; cards bob a little apart.
      ring.rotation.y = time * 0.25;
      cards.forEach((card, k) => {
        const angle = (k / Math.max(1, count)) * Math.PI * 2;
        const burning = burnOf(k, now, liveNow);
        const gone = k < cracked && burning === null;
        const formed =
          formStart === null || !liveNow ? 1 : smooth(((now - formStart) / 1000 - k * FORM_STAGGER) / FORM_SECONDS);
        card.mesh.visible = !gone && formed > 0.001;
        if (!card.mesh.visible) return;
        const lift = (burning ?? 0) * 0.14 + (1 - formed) * -0.25;
        card.mesh.position.set(Math.sin(angle) * RING_RADIUS, Math.sin(time * 1.3 + k * 0.9) * 0.03 + lift, Math.cos(angle) * RING_RADIUS);
        card.mesh.rotation.set(0, angle, Math.sin(time * 0.9 + k) * 0.06 + (burning ?? 0) * 0.3);
        card.mesh.scale.setScalar(0.4 + 0.6 * formed);
        card.material.uniforms.uBurn.value = burning ?? 0;
        card.material.uniforms.uAlpha.value = formed;
        if (burning !== null && burning < 0.75 && random() < 0.35) {
          // Embers off the burning edge, in the ring's turned frame.
          const world = card.mesh.position.clone().applyEuler(ring.rotation).add(ring.position);
          burst(world.x, world.y - CARD_H * 0.3 + burning * CARD_H, world.z, 1, 0.35, now, 0.6);
        }
      });

      // The reveal beat's slash.
      const r = reactionAt(now, liveNow);
      slash.visible = r !== null && r.progress < 1;
      if (r) {
        const fade = r.progress < 0.6 ? 1 : 1 - (r.progress - 0.6) / 0.4;
        slashMaterial.uniforms.uProgress.value = Math.min(1, r.progress / 0.45);
        slashMaterial.uniforms.uAlpha.value = fade;
        if (r.kind === "hit") {
          slash.position.set(0, 0.86, 0.9);
          slash.rotation.set(0, 0, -0.62);
          slash.scale.set(1.75, 0.16, 1);
          slashMaterial.uniforms.uColor.value.set("#f4f4f0");
        } else if (r.kind === "partial") {
          slash.position.set(0.36, 1.12, 0.9);
          slash.rotation.set(0, 0, -0.7);
          slash.scale.set(0.95, 0.09, 1);
          slashMaterial.uniforms.uColor.value.set("#e3b54f");
        } else {
          // A whiff sweeps past the boss's left, where it dodged from.
          slash.position.set(-0.55, 1.0, 0.7);
          slash.rotation.set(0, 0, 0.95);
          slash.scale.set(1.35, 0.07, 1);
          slashMaterial.uniforms.uColor.value.set("#b8b4ab");
        }
      }

      // Sparks fly out, slow and fall a little.
      for (let i = live.length - 1; i >= 0; i--) if (!liveNow || (now - live[i].born) / 1000 > live[i].life) live.splice(i, 1);
      for (let i = 0; i < SPARKS; i++) {
        const spark = live[i];
        if (!spark) {
          sparkLife[i] = 0;
          continue;
        }
        const t = (now - spark.born) / 1000;
        const drag = 1 - Math.exp(-3 * t);
        sparkPositions[i * 3] = spark.x + (spark.vx * drag) / 3;
        sparkPositions[i * 3 + 1] = spark.y + (spark.vy * drag) / 3 - 0.6 * t * t;
        sparkPositions[i * 3 + 2] = spark.z + (spark.vz * drag) / 3;
        sparkLife[i] = 1 - t / spark.life;
      }
      sparkGeometry.attributes.position.needsUpdate = true;
      sparkGeometry.attributes.aLife.needsUpdate = true;
      sparks.visible = live.length > 0;
    },
    busy(now) {
      if (live.length > 0) return true;
      if (beat && (now - beat.start) / 1000 < REACTION_SECONDS[beat.kind]) return true;
      for (const start of burns.values()) if ((now - start) / 1000 < CARD_BURN_SECONDS) return true;
      return formStart !== null && (now - formStart) / 1000 < count * FORM_STAGGER + FORM_SECONDS;
    },
    dispose() {
      disposeCards();
      cardGeometry.dispose();
      slashGeometry.dispose();
      slashMaterial.dispose();
      sparkGeometry.dispose();
      sparkMaterial.dispose();
    },
  };
}
